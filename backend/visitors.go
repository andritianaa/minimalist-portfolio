package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

type visitorRow struct {
	ID       int64     `json:"id"`
	Name     string    `json:"name"`
	FirstAt  time.Time `json:"firstAt"`
	LastAt   time.Time `json:"lastAt"`
	Visits   int       `json:"visits"`
	Country  string    `json:"country"`
	Device   string    `json:"device"`
	Browser  string    `json:"browser"`
	System   string    `json:"system"`
	Referrer string    `json:"referrer"`
	Kinds    []string  `json:"kinds"`
	Seconds  int       `json:"seconds"`
}

// The device is the last one seen, the origin is the very first one.
const visitorColumns = `v.id, v.name, v.first_at, v.last_at, v.visits, l.country, l.device, l.browser, l.os, f.referrer,
	array(select distinct kind from event where visitor_id = v.id order by kind),
	(select coalesce(sum(extract(epoch from last_at - started_at)), 0)::int from visit where visitor_id = v.id)
	from visitor v
	join lateral (select * from visit where visitor_id = v.id order by number desc limit 1) l on true
	join lateral (select * from visit where visitor_id = v.id order by number limit 1) f on true`

// The back office sorts and filters the list itself, so it gets everyone at
// once: this bound is a safety net, and the screen says so when it is reached.
const visitorLimit = 5000

func (s *server) visitors(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `select `+visitorColumns+` order by v.last_at desc, v.id desc limit $1`, visitorLimit+1)
	if err != nil {
		broken(w, err)
		return
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[visitorRow])
	if err != nil {
		broken(w, err)
		return
	}
	more := len(list) > visitorLimit
	if more {
		list = list[:visitorLimit]
	}
	reply(w, map[string]any{"visitors": append([]visitorRow{}, list...), "more": more})
}

type action struct {
	Visit  int64     `json:"-"`
	At     time.Time `json:"at"`
	Kind   string    `json:"kind"`
	Target string    `json:"target"`
}

type visitRow struct {
	ID        int64     `json:"id"`
	Number    int       `json:"number"`
	StartedAt time.Time `json:"startedAt"`
	LastAt    time.Time `json:"lastAt"`
	Lang      string    `json:"lang"`
	Referrer  string    `json:"referrer"`
	Country   string    `json:"country"`
	Device    string    `json:"device"`
	Browser   string    `json:"browser"`
	System    string    `json:"system"`
	Actions   []action  `json:"actions" db:"-"`
}

func visitorParam(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		fail(w, http.StatusNotFound, "Visiteur introuvable.")
	}
	return id, err == nil
}

// visitor gives the last hundred visits of one person, with every action.
func (s *server) visitor(w http.ResponseWriter, r *http.Request) {
	id, ok := visitorParam(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	rows, err := s.db.Query(ctx, `select `+visitorColumns+` where v.id = $1`, id)
	if err != nil {
		broken(w, err)
		return
	}
	who, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[visitorRow])
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, http.StatusNotFound, "Visiteur introuvable.")
		return
	}
	if err != nil {
		broken(w, err)
		return
	}
	rows, err = s.db.Query(ctx, `select id, number, started_at, last_at, lang, referrer, country, device, browser, os
		from visit where visitor_id = $1 order by number desc limit 100`, id)
	if err != nil {
		broken(w, err)
		return
	}
	visits, err := pgx.CollectRows(rows, pgx.RowToStructByPos[visitRow])
	if err != nil {
		broken(w, err)
		return
	}
	ids := make([]int64, len(visits))
	at := map[int64]*visitRow{}
	for i := range visits {
		visits[i].Actions = []action{}
		ids[i] = visits[i].ID
		at[visits[i].ID] = &visits[i]
	}
	rows, err = s.db.Query(ctx, `select visit_id, at, kind, target from event where visit_id = any($1) order by id`, ids)
	if err != nil {
		broken(w, err)
		return
	}
	actions, err := pgx.CollectRows(rows, pgx.RowToStructByPos[action])
	if err != nil {
		broken(w, err)
		return
	}
	for _, a := range actions {
		at[a.Visit].Actions = append(at[a.Visit].Actions, a)
	}
	reply(w, map[string]any{"visitor": who, "visits": visits})
}

func (s *server) nameVisitor(w http.ResponseWriter, r *http.Request) {
	id, ok := visitorParam(w, r)
	if !ok {
		return
	}
	var in struct{ Name string }
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&in) != nil {
		fail(w, http.StatusBadRequest, "Nom illisible.")
		return
	}
	s.changed(w, r, `update visitor set name = $2 where id = $1`, id, clip(in.Name, 60))
}

func (s *server) deleteVisitor(w http.ResponseWriter, r *http.Request) {
	if id, ok := visitorParam(w, r); ok {
		s.changed(w, r, `delete from visitor where id = $1`, id)
	}
}

func (s *server) changed(w http.ResponseWriter, r *http.Request, query string, args ...any) {
	tag, err := s.db.Exec(r.Context(), query, args...)
	if err != nil {
		broken(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		fail(w, http.StatusNotFound, "Visiteur introuvable.")
		return
	}
	reply(w, map[string]bool{"ok": true})
}
