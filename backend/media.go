package main

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"

	"github.com/jackc/pgx/v5"
)

const maxMedia = 12 << 20

// The type is read in the file, never believed from its name.
var mediaTypes = map[string]string{
	"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf",
}

var mediaName = regexp.MustCompile(`^[0-9a-f]{32}\.(jpg|png|webp|pdf)$`)

type mediaRow struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
	File string `json:"file"`
	Mime string `json:"mime"`
	Size int64  `json:"size"`
}

func (s *server) getMedia(w http.ResponseWriter, r *http.Request) {
	file := r.PathValue("file")
	if !mediaName.MatchString(file) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	if filepath.Ext(file) == ".pdf" {
		name := "CV.pdf"
		_ = s.db.QueryRow(r.Context(), `select name from media where file = $1`, file).Scan(&name)
		w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": name}))
	}
	http.ServeFile(w, r, filepath.Join(s.mediaDir, file))
}

func (s *server) listMedia(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `select id, name, file, mime, size from media order by id desc`)
	if err != nil {
		broken(w, err)
		return
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[mediaRow])
	if err != nil {
		broken(w, err)
		return
	}
	if list == nil {
		list = []mediaRow{}
	}
	reply(w, list)
}

func (s *server) uploadMedia(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxMedia+1<<16)
	f, head, err := r.FormFile("file")
	if err != nil {
		fail(w, http.StatusBadRequest, "Fichier manquant ou plus lourd que 12 Mo.")
		return
	}
	defer f.Close()
	data, err := io.ReadAll(f)
	if err != nil {
		fail(w, http.StatusBadRequest, "Fichier illisible.")
		return
	}
	kind := http.DetectContentType(data)
	ext, ok := mediaTypes[kind]
	if !ok {
		fail(w, http.StatusUnsupportedMediaType, "Formats acceptés : JPEG, PNG, WebP et PDF.")
		return
	}
	sum := sha256.Sum256(data)
	file := hex.EncodeToString(sum[:16]) + ext
	if err := os.WriteFile(filepath.Join(s.mediaDir, file), data, 0o644); err != nil {
		broken(w, err)
		return
	}
	row := mediaRow{Name: filepath.Base(head.Filename), File: file, Mime: kind, Size: int64(len(data))}
	err = s.db.QueryRow(r.Context(), `insert into media (name, file, mime, size) values ($1, $2, $3, $4)
		on conflict (file) do update set name = excluded.name returning id`, row.Name, file, kind, row.Size).Scan(&row.ID)
	if err != nil {
		broken(w, err)
		return
	}
	reply(w, row)
}

func (s *server) deleteMedia(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	var file string
	err := s.db.QueryRow(r.Context(), `select file from media where id = $1`, id).Scan(&file)
	if errors.Is(err, pgx.ErrNoRows) {
		fail(w, http.StatusNotFound, "Fichier inconnu.")
		return
	}
	if err != nil {
		broken(w, err)
		return
	}
	var used bool
	err = s.db.QueryRow(r.Context(), `select exists(select 1 from content_draft where strpos(data::text, $1) > 0)
		or exists(select 1 from (select data from content_version order by id desc limit 1) v where strpos(v.data::text, $1) > 0)`, file).Scan(&used)
	if err != nil {
		broken(w, err)
		return
	}
	if used {
		fail(w, http.StatusConflict, "Ce fichier est utilisé dans le contenu.")
		return
	}
	if _, err := s.db.Exec(r.Context(), `delete from media where id = $1`, id); err != nil {
		broken(w, err)
		return
	}
	_ = os.Remove(filepath.Join(s.mediaDir, file))
	reply(w, map[string]bool{"ok": true})
}
