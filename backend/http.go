package main

import (
	"embed"
	"encoding/json"
	"io/fs"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"time"
)

//go:embed web
var web embed.FS

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		if err := s.db.Ping(r.Context()); err != nil {
			http.Error(w, "database", http.StatusServiceUnavailable)
			return
		}
		_, _ = w.Write([]byte("ok"))
	})
	mux.HandleFunc("GET /robots.txt", func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte("User-agent: *\nDisallow: /\n"))
	})

	// Public
	mux.HandleFunc("GET /v1/content", s.public(s.getContent))
	mux.HandleFunc("GET /v1/languages", s.public(s.getLanguages))
	mux.HandleFunc("GET /v1/github", s.public(s.getGithub))
	mux.HandleFunc("POST /v1/collect", s.public(s.collect))
	mux.HandleFunc("OPTIONS /v1/collect", s.public(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}))
	mux.HandleFunc("GET /media/{file}", s.getMedia)

	// Admin
	static, _ := fs.Sub(web, "web")
	files := http.StripPrefix("/admin/", http.FileServerFS(static))
	mux.HandleFunc("GET /admin", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/admin/", http.StatusFound)
	})
	mux.Handle("GET /admin/", files)
	mux.HandleFunc("POST /admin/api/login", s.action(s.login))
	mux.HandleFunc("POST /admin/api/logout", s.action(s.private(s.logout)))
	mux.HandleFunc("PUT /admin/api/password", s.action(s.private(s.changePassword)))
	mux.HandleFunc("GET /admin/api/me", s.private(s.me))
	mux.HandleFunc("GET /admin/api/stats", s.private(s.stats))
	mux.HandleFunc("GET /admin/api/visitors", s.private(s.visitors))
	mux.HandleFunc("GET /admin/api/visitors/{id}", s.private(s.visitor))
	mux.HandleFunc("PUT /admin/api/visitors/{id}", s.action(s.private(s.nameVisitor)))
	mux.HandleFunc("DELETE /admin/api/visitors/{id}", s.action(s.private(s.deleteVisitor)))
	mux.HandleFunc("GET /admin/api/draft", s.private(s.getDraft))
	mux.HandleFunc("PUT /admin/api/draft", s.action(s.private(s.putDraft)))
	mux.HandleFunc("POST /admin/api/publish", s.action(s.private(s.publish)))
	mux.HandleFunc("GET /admin/api/versions", s.private(s.versions))
	mux.HandleFunc("POST /admin/api/versions/{id}/restore", s.action(s.private(s.restore)))
	mux.HandleFunc("GET /admin/api/resumes", s.private(s.listResumes))
	mux.HandleFunc("POST /admin/api/resumes", s.action(s.private(s.addResume)))
	mux.HandleFunc("GET /admin/api/resumes/{id}", s.private(s.getResume))
	mux.HandleFunc("PUT /admin/api/resumes/{id}", s.action(s.private(s.putResume)))
	mux.HandleFunc("DELETE /admin/api/resumes/{id}", s.action(s.private(s.deleteResume)))
	mux.HandleFunc("GET /admin/api/media", s.private(s.listMedia))
	mux.HandleFunc("POST /admin/api/media", s.action(s.private(s.uploadMedia)))
	mux.HandleFunc("DELETE /admin/api/media/{id}", s.action(s.private(s.deleteMedia)))

	// Every other path goes to the site itself.
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, s.site+r.URL.RequestURI(), http.StatusMovedPermanently)
	})
	return s.headers(mux)
}

func (s *server) headers(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("X-Robots-Tag", "noindex")
		h.Set("Strict-Transport-Security", "max-age=31536000")
		if strings.HasPrefix(r.URL.Path, "/admin") {
			h.Set("Cache-Control", "no-store")
			// The files of the resume engine carry their hash in their name.
			if strings.HasPrefix(r.URL.Path, "/admin/engine/") && r.URL.Path != "/admin/engine/index.js" {
				h.Set("Cache-Control", "private, max-age=31536000, immutable")
			}
			h.Set("X-Frame-Options", "DENY")
			h.Set("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self' https: data: blob: "+s.site+"; font-src 'self'; connect-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
		}
		next.ServeHTTP(w, r)
	})
}

// public opens a route to the portfolio's own pages.
func (s *server) public(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		if o := r.Header.Get("Origin"); s.origins[o] {
			w.Header().Set("Access-Control-Allow-Origin", o)
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		}
		next(w, r)
	}
}

// action guards writes: a page of another site cannot add this header without
// a preflight, which no admin route answers.
func (s *server) action(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Admin") != "1" {
			fail(w, http.StatusForbidden, "Requête refusée.")
			return
		}
		next(w, r)
	}
}

func clientIP(r *http.Request) string { return r.Header.Get("X-Real-IP") }

func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("reply", "error", err)
	}
}

func fail(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}

func broken(w http.ResponseWriter, err error) {
	slog.Error("request", "error", err)
	fail(w, http.StatusInternalServerError, "Le serveur a rencontré une erreur.")
}

// limiter counts hits per key over a fixed window.
type limiter struct {
	mu     sync.Mutex
	max    int
	window time.Duration
	hits   map[string]*hit
}

type hit struct {
	count int
	until time.Time
}

func newLimiter(max int, window time.Duration) *limiter {
	return &limiter{max: max, window: window, hits: map[string]*hit{}}
}

func (l *limiter) allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if len(l.hits) > 10000 {
		for k, h := range l.hits {
			if now.After(h.until) {
				delete(l.hits, k)
			}
		}
	}
	h := l.hits[key]
	if h == nil || now.After(h.until) {
		l.hits[key] = &hit{1, now.Add(l.window)}
		return true
	}
	h.count++
	return h.count <= l.max
}

func (l *limiter) reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.hits, key)
}
