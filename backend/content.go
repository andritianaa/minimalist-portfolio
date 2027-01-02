package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

// The content the site was first published with. It also is the reference of
// the shape: a draft that lost a field cannot be published.
//
//go:embed seed/content.json
var seedContent []byte

const maxContent = 2 << 20

func (s *server) seed(ctx context.Context) error {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	tag, err := tx.Exec(ctx, `insert into content_draft (id, data) values (1, $1) on conflict do nothing`, seedContent)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 1 {
		if _, err := tx.Exec(ctx, `insert into content_version (data) values ($1)`, seedContent); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (s *server) getContent(w http.ResponseWriter, r *http.Request) {
	var id int64
	var data json.RawMessage
	err := s.db.QueryRow(r.Context(), `select id, data from content_version order by id desc limit 1`).Scan(&id, &data)
	if err != nil {
		broken(w, err)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=30")
	tag := fmt.Sprintf(`"%d"`, id)
	w.Header().Set("ETag", tag)
	if r.Header.Get("If-None-Match") == tag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	reply(w, map[string]any{"version": id, "content": data})
}

func (s *server) getDraft(w http.ResponseWriter, r *http.Request) {
	var data json.RawMessage
	var revision int64
	var changed bool
	err := s.db.QueryRow(r.Context(), `select d.data, d.revision,
		d.data <> (select data from content_version order by id desc limit 1)
		from content_draft d`).Scan(&data, &revision, &changed)
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]any{"data": data, "revision": revision, "changed": changed})
}

// sameShape says where a value stops looking like its model. Lists may grow,
// shrink or be empty; every item keeps the shape of the first model item.
func sameShape(model, value any, at string) error {
	switch m := model.(type) {
	case map[string]any:
		v, ok := value.(map[string]any)
		if !ok {
			return fmt.Errorf("%s : bloc attendu", at)
		}
		for k, sub := range m {
			got, ok := v[k]
			if !ok {
				return fmt.Errorf("%s.%s manque", at, k)
			}
			if err := sameShape(sub, got, at+"."+k); err != nil {
				return err
			}
		}
	case []any:
		v, ok := value.([]any)
		if !ok {
			return fmt.Errorf("%s : liste attendue", at)
		}
		if len(m) == 0 {
			return nil
		}
		for i, item := range v {
			if err := sameShape(m[0], item, fmt.Sprintf("%s[%d]", at, i+1)); err != nil {
				return err
			}
		}
	case string:
		if _, ok := value.(string); !ok {
			return fmt.Errorf("%s : texte attendu", at)
		}
	case bool:
		if _, ok := value.(bool); !ok {
			return fmt.Errorf("%s : oui ou non attendu", at)
		}
	}
	return nil
}

func checkShape(data []byte) error {
	var model, value any
	if err := json.Unmarshal(seedContent, &model); err != nil {
		return err
	}
	if err := json.Unmarshal(data, &value); err != nil {
		return errors.New("contenu illisible")
	}
	return sameShape(model, value, "contenu")
}

func (s *server) putDraft(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Data     json.RawMessage
		Revision int64
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxContent)).Decode(&in); err != nil {
		fail(w, http.StatusBadRequest, "Contenu illisible ou trop lourd.")
		return
	}
	if err := checkShape(in.Data); err != nil {
		fail(w, http.StatusUnprocessableEntity, "Contenu incomplet : "+err.Error())
		return
	}
	var revision int64
	err := s.db.QueryRow(r.Context(), `update content_draft set data = $1, revision = revision + 1, updated_at = now()
		where revision = $2 returning revision`, in.Data, in.Revision).Scan(&revision)
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, http.StatusConflict, "Le brouillon a changé dans un autre onglet. Rechargez la page.")
		return
	}
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]int64{"revision": revision})
}

func (s *server) publish(w http.ResponseWriter, r *http.Request) {
	var draft []byte
	if err := s.db.QueryRow(r.Context(), `select data from content_draft`).Scan(&draft); err != nil {
		broken(w, err)
		return
	}
	if err := checkShape(draft); err != nil {
		fail(w, http.StatusUnprocessableEntity, "Contenu incomplet : "+err.Error())
		return
	}
	var id int64
	if err := s.db.QueryRow(r.Context(), `insert into content_version (data) values ($1) returning id`, draft).Scan(&id); err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]int64{"version": id})
}

func (s *server) versions(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `select id, published_at from content_version order by id desc limit 50`)
	if err != nil {
		broken(w, err)
		return
	}
	type version struct {
		ID int64     `json:"id"`
		At time.Time `json:"at"`
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[version])
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, list)
}

// restore only refills the draft: going back online stays a decision.
func (s *server) restore(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		fail(w, http.StatusBadRequest, "Version inconnue.")
		return
	}
	var old []byte
	if err := s.db.QueryRow(r.Context(), `select data from content_version where id = $1`, id).Scan(&old); err == nil && checkShape(old) != nil {
		// Its fields changed since: it could be neither saved nor published.
		fail(w, http.StatusUnprocessableEntity, "Cette version est trop ancienne : le site a changé de structure depuis.")
		return
	}
	tag, err := s.db.Exec(r.Context(), `update content_draft set revision = revision + 1, updated_at = now(),
		data = v.data from content_version v where v.id = $1`, id)
	if err != nil {
		broken(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		fail(w, http.StatusNotFound, "Version inconnue.")
		return
	}
	_, _ = io.Copy(io.Discard, r.Body)
	reply(w, map[string]bool{"ok": true})
}
