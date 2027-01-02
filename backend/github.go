package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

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

func readYear(ctx context.Context, user string, year int) (map[string]int, error) {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		fmt.Sprintf("https://github.com/users/%s/contributions?from=%d-01-01&to=%d-12-31", url.PathEscape(user), year, year), nil)
	if err != nil {
		return nil, err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil {
		return nil, err
	}
	days := parseCalendar(string(body))
	// A changed page must never erase what is known.
	if res.StatusCode != http.StatusOK || len(days) < 300 {
		return nil, fmt.Errorf("calendar of %s, %d: status %d, %d days", user, year, res.StatusCode, len(days))
	}
	return days, nil
}

// readGithub refreshes the last days, or every year when the account or the
// first year changed in the back office. Everything is read before anything is
// written: a wrong account leaves the calendar as it was.
func (s *server) readGithub(ctx context.Context) error {
	c, err := s.readSettings(ctx)
	if err != nil {
		return err
	}
	now := time.Now().In(s.zone.Load())
	since := c.since(now)
	var user string
	var from int
	err = s.db.QueryRow(ctx, `select username, since from github_account`).Scan(&user, &from)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	known := err == nil
	first := now.AddDate(0, 0, -7).Year()
	if !known || user != c.GithubUsername || from != since {
		first = since
	}
	dates, counts := []string{}, []int{}
	for y := first; c.GithubUsername != "" && y <= now.Year(); y++ {
		days, err := readYear(ctx, c.GithubUsername, y)
		if err != nil {
			return err
		}
		for d, n := range days {
			dates, counts = append(dates, d), append(counts, n)
		}
	}
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		if known && user != c.GithubUsername {
			if _, err := tx.Exec(ctx, `delete from github_day`); err != nil {
				return err
			}
		}
		if _, err := tx.Exec(ctx, `insert into github_day (day, count) select d::date, n from unnest($1::text[], $2::int[]) t(d, n)
			on conflict (day) do update set count = excluded.count`, dates, counts); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `insert into github_account (id, username, since) values (1, $1, $2)
			on conflict (id) do update set username = $1, since = $2`, c.GithubUsername, since)
		return err
	})
}

// daily refreshes the calendar every six hours, or after a publication, and
// drops what has expired.
func (s *server) daily(ctx context.Context) {
	for {
		if err := s.readGithub(ctx); err != nil {
			slog.Warn("github", "error", err)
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
		case <-s.wake:
		case <-time.After(6 * time.Hour):
		}
	}
}

// getGithub answers {"2026": [0, 3, …]}: one count per day from 1 January.
func (s *server) getGithub(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `select extract(year from day)::int, array_agg(count order by day)
		from github_day where day <= current_date
		and extract(year from day) >= coalesce((select since from github_account), 0) group by 1`)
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
