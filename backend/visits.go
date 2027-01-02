package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// What a visitor can do on the page. "leave" only moves the end of the visit.
var kinds = map[string]bool{
	"view": true, "cv": true, "whatsapp": true, "email": true, "project": true, "social": true, "post": true,
	"section": true, "look": true, "year": true, "theme": true, "language": true, "leave": true,
}

// After this long without a sign, the same visitor starts a new visit.
const visitGap = 30 * time.Minute

// errStale rolls back a page closed long after its visit ended.
var errStale = errors.New("no open visit")

var visitorID = regexp.MustCompile(`^[0-9a-f]{32}$`)

var bots = regexp.MustCompile(`(?i)bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python|axios|node|vercel|facebookexternalhit|monitor`)

func clip(v string, n int) string {
	r := []rune(strings.TrimSpace(v))
	if len(r) > n {
		r = r[:n]
	}
	return strings.ReplaceAll(string(r), "\x00", "")
}

func (s *server) collect(w http.ResponseWriter, r *http.Request) {
	ua := r.UserAgent()
	// Nothing is said of what is ignored: the page never waits for an answer.
	defer w.WriteHeader(http.StatusNoContent)
	if !s.origins[r.Header.Get("Origin")] || ua == "" || bots.MatchString(ua) || !s.collects.allow(clientIP(r)) {
		return
	}
	var in beacon
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in) != nil || !kinds[in.Kind] {
		return
	}
	now := time.Now().In(s.zone.Load())
	key, err := s.visitorKey(r, in.Visitor, now.Format(time.DateOnly))
	if err != nil {
		slog.Error("visitor", "error", err)
		return
	}
	if err := s.record(r.Context(), key, in, r, now); err != nil && !errors.Is(err, errStale) {
		slog.Error("event", "error", err)
	}
}

type beacon struct{ Kind, Target, Path, Lang, Referrer, Visitor string }

// visitorKey never keeps the identifier itself, only its digest. A browser that
// gives none is told apart by a digest that changes every day.
func (s *server) visitorKey(r *http.Request, id, day string) ([]byte, error) {
	from := "id|" + id
	if !visitorID.MatchString(id) {
		salt, err := s.salt(r.Context(), day)
		if err != nil {
			return nil, err
		}
		from = "day|" + string(salt) + "|" + clientIP(r) + "|" + r.UserAgent()
	}
	sum := sha256.Sum256([]byte(from))
	return sum[:16], nil
}

func (s *server) record(ctx context.Context, key []byte, in beacon, r *http.Request, now time.Time) error {
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		// Either query locks the visitor: two signals sent together share one visit.
		// The update comes first because an upsert burns an id on every signal.
		var visitor int64
		err := tx.QueryRow(ctx, `update visitor set last_at = $2 where key = $1 returning id`, key, now).Scan(&visitor)
		if errors.Is(err, pgx.ErrNoRows) {
			err = tx.QueryRow(ctx, `insert into visitor (key, first_at, last_at) values ($1, $2, $2)
			on conflict (key) do update set last_at = excluded.last_at returning id`, key, now).Scan(&visitor)
		}
		if err != nil {
			return err
		}
		var visit int64
		err = tx.QueryRow(ctx, `update visit set last_at = $2 where id = (select id from visit where visitor_id = $1 and last_at > $3
			order by number desc limit 1) returning id`, visitor, now, now.Add(-visitGap)).Scan(&visit)
		if errors.Is(err, pgx.ErrNoRows) {
			if in.Kind == "leave" {
				return errStale
			}
			visit, err = s.openVisit(ctx, tx, visitor, in, r, now)
		}
		if err != nil || in.Kind == "leave" {
			return err
		}
		_, err = tx.Exec(ctx, `insert into event (at, day, visitor_id, visit_id, kind, target, path) values ($1, $2, $3, $4, $5, $6, $7)`,
			now, now.Format(time.DateOnly), visitor, visit, in.Kind, clip(in.Target, 80), clip(in.Path, 120))
		return err
	})
}

func (s *server) openVisit(ctx context.Context, tx pgx.Tx, visitor int64, in beacon, r *http.Request, now time.Time) (int64, error) {
	country := r.Header.Get("CF-IPCountry")
	if len(country) != 2 || country == "XX" {
		country = ""
	}
	device, browser, system := describe(r.UserAgent())
	var id int64
	err := tx.QueryRow(ctx, `with v as (update visitor set visits = visits + 1 where id = $1 returning visits)
		insert into visit (visitor_id, number, day, started_at, last_at, lang, referrer, country, device, browser, os)
		select $1, visits, $2, $3, $3, $4, $5, $6, $7, $8, $9 from v returning id`, visitor, now.Format(time.DateOnly), now,
		clip(in.Lang, 5), s.referrer(in.Referrer), country, device, browser, system).Scan(&id)
	return id, err
}

func (s *server) salt(ctx context.Context, day string) ([]byte, error) {
	fresh := make([]byte, 32)
	if _, err := rand.Read(fresh); err != nil {
		return nil, err
	}
	var salt []byte
	err := s.db.QueryRow(ctx, `insert into visit_salt (day, salt) values ($1, $2)
		on conflict (day) do update set day = excluded.day returning salt`, day, fresh).Scan(&salt)
	return salt, err
}

// referrer keeps the site a visitor came from, never the full address.
func (s *server) referrer(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" || s.origins[u.Scheme+"://"+u.Host] {
		return ""
	}
	return clip(strings.TrimPrefix(strings.ToLower(u.Hostname()), "www."), 80)
}

func describe(ua string) (device, browser, system string) {
	has := func(v string) bool { return strings.Contains(ua, v) }
	device = "Ordinateur"
	if has("iPad") || has("Tablet") || (has("Android") && !has("Mobile")) {
		device = "Tablette"
	} else if has("Mobi") || has("iPhone") || has("Android") {
		device = "Téléphone"
	}
	switch {
	case has("LinkedInApp"):
		browser = "LinkedIn"
	case has("FBAN"), has("FBAV"):
		browser = "Facebook"
	case has("Instagram"):
		browser = "Instagram"
	case has("Edg"):
		browser = "Edge"
	case has("OPR"), has("Opera"):
		browser = "Opera"
	case has("SamsungBrowser"):
		browser = "Samsung Internet"
	case has("Firefox"), has("FxiOS"):
		browser = "Firefox"
	case has("Chrome"), has("CriOS"):
		browser = "Chrome"
	case has("Safari"):
		browser = "Safari"
	default:
		browser = "Autre"
	}
	switch {
	case has("iPhone"), has("iPad"):
		system = "iOS"
	case has("Android"):
		system = "Android"
	case has("Windows"):
		system = "Windows"
	case has("Mac OS X"):
		system = "macOS"
	case has("Linux"):
		system = "Linux"
	default:
		system = "Autre"
	}
	return device, browser, system
}

// bucket is one bar of the chart: a day, or a week.
type bucket struct {
	Day       string `json:"day"`
	Visitors  int    `json:"visitors"`
	Returning int    `json:"returning"`
	Visits    int    `json:"visits"`
	CV        int    `json:"cv"`
	Whatsapp  int    `json:"whatsapp"`
	Email     int    `json:"email"`
	Project   int    `json:"project"`
}

type hour struct {
	Weekday int `json:"weekday"`
	Hour    int `json:"hour"`
	Count   int `json:"count"`
}

type share struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}

type recent struct {
	Visitor     int64     `json:"visitor"`
	VisitorName string    `json:"visitorName"`
	Number      int       `json:"number"`
	At          time.Time `json:"at"`
	Kind        string    `json:"kind"`
	Target      string    `json:"target"`
	Lang        string    `json:"lang"`
	Referrer    string    `json:"referrer"`
	Country     string    `json:"country"`
	Device      string    `json:"device"`
	Browser     string    `json:"browser"`
}

func (s *server) stats(w http.ResponseWriter, r *http.Request) {
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	if days != 7 && days != 90 && days != 365 {
		days = 30
	}
	ctx := r.Context()
	today := time.Now().In(s.zone.Load())
	from := today.AddDate(0, 0, 1-days).Format(time.DateOnly)
	before := today.AddDate(0, 0, 1-2*days).Format(time.DateOnly)
	to := today.Format(time.DateOnly)

	// A year of bars reads better by week.
	unit := "day"
	if days > 90 {
		unit = "week"
	}
	rows, err := s.db.Query(ctx, `with v as (
			select date_trunc($3, day::timestamp) b, count(distinct visitor_id)::int visitors,
				count(distinct visitor_id) filter (where number > 1)::int back, count(*)::int visits
			from visit where day between $1 and $2 group by 1
		), e as (
			select date_trunc($3, day::timestamp) b, count(*) filter (where kind = 'cv')::int cv, count(*) filter (where kind = 'whatsapp')::int whatsapp,
				count(*) filter (where kind = 'email')::int email, count(*) filter (where kind = 'project')::int project
			from event where day between $1 and $2 group by 1
		)
		select to_char(d, 'YYYY-MM-DD'), coalesce(visitors, 0), coalesce(back, 0), coalesce(visits, 0),
			coalesce(cv, 0), coalesce(whatsapp, 0), coalesce(email, 0), coalesce(project, 0)
		from generate_series(date_trunc($3, $1::date::timestamp), $2::date::timestamp, ('1 ' || $3)::interval) d
		left join v on v.b = d left join e on e.b = d order by d`, from, to, unit)
	if err != nil {
		broken(w, err)
		return
	}
	series, err := pgx.CollectRows(rows, pgx.RowToStructByPos[bucket])
	if err != nil {
		broken(w, err)
		return
	}
	totals := func(a, b string) (map[string]int, error) {
		rows, err := s.db.Query(ctx, `select kind, count(*)::int from event where day >= $1 and day < $2 group by kind
			union all select 'visitors', count(distinct visitor_id)::int from visit where day >= $1 and day < $2
			union all select 'visits', count(*)::int from visit where day >= $1 and day < $2
			union all select 'returning', count(distinct visitor_id)::int from visit where number > 1 and day >= $1 and day < $2
			union all select 'seconds', coalesce(percentile_cont(0.5) within group (order by extract(epoch from last_at - started_at)), 0)::int
				from visit where last_at > started_at and day >= $1 and day < $2`, a, b)
		if err != nil {
			return nil, err
		}
		list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[share])
		out := map[string]int{}
		for _, x := range list {
			out[x.Name] = x.Count
		}
		return out, err
	}
	tomorrow := today.AddDate(0, 0, 1).Format(time.DateOnly)
	now, err := totals(from, tomorrow)
	if err != nil {
		broken(w, err)
		return
	}
	previous, err := totals(before, from)
	if err != nil {
		broken(w, err)
		return
	}
	top := map[string][]share{}
	for name, q := range map[string]string{
		"referrers": `select case when referrer = '' then 'Accès direct' else referrer end, count(distinct visitor_id)::int from visit where day >= $1 group by 1 order by 2 desc, 1 limit 10`,
		"countries": `select country, count(distinct visitor_id)::int from visit where day >= $1 group by 1 order by 2 desc, 1 limit 10`,
		"devices":   `select device, count(distinct visitor_id)::int from visit where day >= $1 group by 1 order by 2 desc, 1`,
		"browsers":  `select browser, count(distinct visitor_id)::int from visit where day >= $1 group by 1 order by 2 desc, 1 limit 8`,
		"languages": `select lang, count(distinct visitor_id)::int from visit where day >= $1 group by 1 order by 2 desc, 1`,
		"projects":  `select target, count(*)::int from event where kind = 'project' and day >= $1 group by 1 order by 2 desc, 1 limit 20`,
		"looks":     `select target, count(*)::int from event where kind = 'look' and day >= $1 group by 1 order by 2 desc, 1`,
		"sections":  `select target, count(distinct visit_id)::int from event where kind = 'section' and day >= $1 group by 1`,
		// How many visits went as far as each step, whatever came before.
		"steps": `select step, count(distinct visit_id)::int from (
			select visit_id, case when kind in ('section', 'look', 'project') then 'read' end step from event where day >= $1
			union all select visit_id, 'look' from event where day >= $1 and (kind in ('look', 'project'))
			union all select visit_id, 'open' from event where day >= $1 and kind = 'project'
			union all select visit_id, 'contact' from event where day >= $1 and kind in ('cv', 'whatsapp', 'email')) x
			where step is not null group by 1`,
		"durations": `select case when s < 10 then '10' when s < 30 then '30' when s < 60 then '60' when s < 180 then '180' when s < 600 then '600' else 'more' end, count(*)::int
			from (select extract(epoch from last_at - started_at) s from visit where day >= $1 and last_at > started_at) x group by 1`,
		"socials": `select target, count(*)::int from event where kind in ('social', 'post') and day >= $1 group by 1 order by 2 desc, 1 limit 10`,
	} {
		rows, err := s.db.Query(ctx, q, from)
		if err != nil {
			broken(w, err)
			return
		}
		list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[share])
		if err != nil {
			broken(w, err)
			return
		}
		top[name] = append([]share{}, list...)
	}
	// Monday is 1. Hours are those of the time zone set in the back office.
	zone := s.zone.Load().String()
	rows, err = s.db.Query(ctx, `select extract(isodow from at)::int, extract(hour from at)::int, count(*)::int
		from (select started_at at time zone $2 at from visit where day >= $1) x group by 1, 2`, from, zone)
	if err != nil {
		broken(w, err)
		return
	}
	hours, err := pgx.CollectRows(rows, pgx.RowToStructByPos[hour])
	if err != nil {
		broken(w, err)
		return
	}
	rows, err = s.db.Query(ctx, `select v.id, v.name, t.number, e.at, e.kind, e.target, t.lang, t.referrer, t.country, t.device, t.browser
		from event e join visit t on t.id = e.visit_id join visitor v on v.id = e.visitor_id
		where e.day >= $1 and e.kind not in ('section', 'look') order by e.id desc limit 40`, from)
	if err != nil {
		broken(w, err)
		return
	}
	last, err := pgx.CollectRows(rows, pgx.RowToStructByPos[recent])
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]any{"days": days, "unit": unit, "zone": zone, "hours": append([]hour{}, hours...), "series": series, "totals": now, "previous": previous, "top": top, "recent": append([]recent{}, last...)})
}
