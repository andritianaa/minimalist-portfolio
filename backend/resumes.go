package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

const maxResume = 2 << 20

type resumeRow struct {
	ID       int64     `json:"id"`
	Name     string    `json:"name"`
	Lang     string    `json:"lang"`
	Revision int64     `json:"revision"`
	Updated  time.Time `json:"updated"`
}

type resumeInput struct {
	Name     string          `json:"name"`
	Lang     string          `json:"lang"`
	Revision int64           `json:"revision"`
	Data     json.RawMessage `json:"data"`
}

func readResume(w http.ResponseWriter, r *http.Request) (in resumeInput, ok bool) {
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxResume)).Decode(&in); err != nil {
		fail(w, http.StatusBadRequest, "Document illisible ou trop lourd.")
		return in, false
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" || len([]rune(in.Name)) > 120 || !slices.Contains(languages, in.Lang) {
		fail(w, http.StatusBadRequest, "Il faut un nom de 120 caractères au plus et une langue connue.")
		return in, false
	}
	var data map[string]json.RawMessage
	if json.Unmarshal(in.Data, &data) != nil || data["basics"] == nil || data["metadata"] == nil || data["sections"] == nil {
		fail(w, http.StatusBadRequest, "Ce document n'est pas un CV.")
		return in, false
	}
	return in, true
}

func (s *server) listResumes(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `select id, name, lang, revision, updated_at from resume order by updated_at desc`)
	if err != nil {
		broken(w, err)
		return
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[resumeRow])
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, append([]resumeRow{}, list...))
}

func (s *server) getResume(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	var row resumeRow
	var data json.RawMessage
	err := s.db.QueryRow(r.Context(), `select id, name, lang, revision, updated_at, data from resume where id = $1`, id).
		Scan(&row.ID, &row.Name, &row.Lang, &row.Revision, &row.Updated, &data)
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, http.StatusNotFound, "Ce document n'existe plus.")
		return
	}
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, struct {
		resumeRow
		Data json.RawMessage `json:"data"`
	}{row, data})
}

func (s *server) addResume(w http.ResponseWriter, r *http.Request) {
	in, ok := readResume(w, r)
	if !ok {
		return
	}
	var id int64
	if err := s.db.QueryRow(r.Context(), `insert into resume (name, lang, data) values ($1, $2, $3) returning id`, in.Name, in.Lang, in.Data).Scan(&id); err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]int64{"id": id})
}

func (s *server) putResume(w http.ResponseWriter, r *http.Request) {
	in, ok := readResume(w, r)
	if !ok {
		return
	}
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	var revision int64
	err := s.db.QueryRow(r.Context(), `update resume set name = $2, lang = $3, data = $4, revision = revision + 1, updated_at = now()
		where id = $1 and revision = $5 returning revision`, id, in.Name, in.Lang, in.Data, in.Revision).Scan(&revision)
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, http.StatusConflict, "Ce document a changé ailleurs. Rechargez-le.")
		return
	}
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]int64{"revision": revision})
}

func (s *server) deleteResume(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if _, err := s.db.Exec(r.Context(), `delete from resume where id = $1`, id); err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]bool{"ok": true})
}
