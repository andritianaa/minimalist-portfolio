package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"slices"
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
	if err := upgrade(ctx, tx); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

// complete adds to value the fields its model gained since, and says whether
// it did. What is already written never changes.
func complete(model, value any) bool {
	m, ok := model.(map[string]any)
	v, same := value.(map[string]any)
	if !ok || !same {
		return false
	}
	added := false
	for k, sub := range m {
		if got, ok := v[k]; !ok {
			v[k] = sub
			added = true
		} else if complete(sub, got) {
			added = true
		}
	}
	return added
}

// blank keeps the shape of a value and empties its texts: the site shows those
// of the default language instead.
func blank(value any) any {
	switch v := value.(type) {
	case map[string]any:
		out := map[string]any{}
		for k, sub := range v {
			out[k] = blank(sub)
		}
		return out
	case []any:
		return []any{}
	case string:
		return ""
	}
	return value
}

// upgrade completes the draft and every version, so that content written before
// a new field existed can still be saved, published and restored.
func upgrade(ctx context.Context, tx pgx.Tx) error {
	var model any
	if err := json.Unmarshal(seedContent, &model); err != nil {
		return err
	}
	for _, q := range [][2]string{
		{`select id::bigint, data from content_draft for update`, `update content_draft set data = $2, revision = revision + 1 where id = $1`},
		{`select id, data from content_version for update`, `update content_version set data = $2 where id = $1`},
	} {
		rows, err := tx.Query(ctx, q[0])
		if err != nil {
			return err
		}
		type row struct {
			ID   int64
			Data []byte
		}
		list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[row])
		if err != nil {
			return err
		}
		for _, r := range list {
			var value any
			if err := json.Unmarshal(r.Data, &value); err != nil {
				return err
			}
			added := complete(model, value)
			if site, ok := value.(map[string]any); ok {
				for _, l := range languages {
					if texts, ok := site[l]; ok && complete(blank(model.(map[string]any)["en"]), texts) {
						added = true
					}
				}
			}
			if !added {
				continue
			}
			data, err := json.Marshal(value)
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, q[1], r.ID, data); err != nil {
				return err
			}
		}
	}
	return nil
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
	// A version can be completed by upgrade: its length is part of the tag.
	tag := fmt.Sprintf(`"%d-%d"`, id, len(data))
	w.Header().Set("ETag", tag)
	if r.Header.Get("If-None-Match") == tag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	reply(w, map[string]any{"version": id, "content": data})
}

// getLanguages lets the site choose a language before it loads any content.
func (s *server) getLanguages(w http.ResponseWriter, r *http.Request) {
	var data []byte
	if err := s.db.QueryRow(r.Context(), `select data->'display' from content_version order by id desc limit 1`).Scan(&data); err != nil {
		broken(w, err)
		return
	}
	var d display
	if err := json.Unmarshal(data, &d); err != nil {
		broken(w, err)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=30")
	reply(w, map[string]any{"languages": d.Languages, "defaultLanguage": d.DefaultLanguage})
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
	if err := sameShape(model, value, "contenu"); err != nil {
		return err
	}
	reference, site := model.(map[string]any), value.(map[string]any)
	for key, texts := range site {
		if _, known := reference[key]; known {
			continue
		}
		if !slices.Contains(languages, key) {
			return fmt.Errorf("%s est inconnu", key)
		}
		if err := sameShape(reference["en"], texts, key); err != nil {
			return err
		}
	}
	if d, ok := site["display"].(map[string]any); ok {
		for _, l := range d["languages"].([]any) {
			if _, ok := site[l.(string)]; !ok {
				return fmt.Errorf("les textes manquent pour la langue %s", l)
			}
		}
	}
	return nil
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
	if err := checkValues(draft); err != nil {
		fail(w, http.StatusUnprocessableEntity, "À corriger avant de publier : "+err.Error()+".")
		return
	}
	var id int64
	if err := s.db.QueryRow(r.Context(), `insert into content_version (data) values ($1) returning id`, draft).Scan(&id); err != nil {
		broken(w, err)
		return
	}
	select {
	case s.wake <- struct{}{}:
	default:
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
