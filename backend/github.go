package main

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// How far back the calendar is read the first time.
const pastYears = 5

var (
	cell = regexp.MustCompile(`data-date="(\d{4}-\d{2}-\d{2})" id="(contribution-day-component-\d+-\d+)"`)
	tip  = regexp.MustCompile(`for="(contribution-day-component-\d+-\d+)"[^>]*>\s*(No|[\d,]+) contributions?`)
)

// parseCalendar reads the public contribution calendar: it counts private
// work too, which the API of a personal token does not.
func parseCalendar(page string) map[string]int {
	days := map[string]string{}
	for _, m := range cell.FindAllStringSubmatch(page, -1) {
		days[m[2]] = m[1]
	}
	out := map[string]int{}
	for _, m := range tip.FindAllStringSubmatch(page, -1) {
		if day, ok := days[m[1]]; ok {
			n, _ := strconv.Atoi(strings.ReplaceAll(m[2], ",", ""))
			out[day] = n
		}
	}
	return out
}

func (s *server) readYear(ctx context.Context, year int) error {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		fmt.Sprintf("https://github.com/users/%s/contributions?from=%d-01-01&to=%d-12-31", url.PathEscape(s.github), year, year), nil)
	if err != nil {
		return err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil {
		return err
	}
	days := parseCalendar(string(body))
	// A changed page must never erase what is known.
	if res.StatusCode != http.StatusOK || len(days) < 300 {
		return fmt.Errorf("calendar %d: status %d, %d days", year, res.StatusCode, len(days))
	}
	dates, counts := make([]string, 0, len(days)), make([]int, 0, len(days))
	for d, n := range days {
		dates, counts = append(dates, d), append(counts, n)
	}
	_, err = s.db.Exec(ctx, `insert into github_day (day, count) select d::date, n from unnest($1::text[], $2::int[]) t(d, n)
		on conflict (day) do update set count = excluded.count`, dates, counts)
	return err
}

// daily refreshes the calendar every six hours and drops old salts.
func (s *server) daily(ctx context.Context) {
	for first := true; ; first = false {
		now := time.Now().In(s.zone)
		from := now.AddDate(0, 0, -7).Year()
		var known int
		_ = s.db.QueryRow(ctx, `select count(*) from github_day`).Scan(&known)
		if first && known == 0 {
			from = now.Year() - pastYears
		}
		for y := from; s.github != "" && y <= now.Year(); y++ {
			if err := s.readYear(ctx, y); err != nil {
				slog.Warn("github", "error", err)
			}
		}
		if _, err := s.db.Exec(ctx, `delete from visit_salt where day < current_date - 1`); err != nil {
			slog.Warn("salts", "error", err)
		}
		if _, err := s.db.Exec(ctx, `delete from visitor where last_at < now() - interval '13 months'`); err != nil {
			slog.Warn("visitors", "error", err)
		}
		if _, err := s.db.Exec(ctx, `delete from session where expires_at < now()`); err != nil {
			slog.Warn("sessions", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(6 * time.Hour):
		}
	}
}

// getGithub answers {"2026": [0, 3, …]}: one count per day from 1 January.
func (s *server) getGithub(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `select extract(year from day)::int, array_agg(count order by day)
		from github_day where day <= current_date group by 1`)
	if err != nil {
		broken(w, err)
		return
	}
	defer rows.Close()
	years := map[string][]int32{}
	for rows.Next() {
		var year int
		var counts []int32
		if err := rows.Scan(&year, &counts); err != nil {
			broken(w, err)
			return
		}
		years[strconv.Itoa(year)] = counts
	}
	if err := rows.Err(); err != nil {
		broken(w, err)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=3600")
	reply(w, years)
}
