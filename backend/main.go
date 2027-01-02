// Portfolio API: published content, visit counts and the back office.
package main

import (
	"context"
	_ "embed"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed schema.sql
var schema string

type server struct {
	db       *pgxpool.Pool
	site     string // public address of the portfolio
	mediaDir string
	secure   bool // cookies over HTTPS only
	origins  map[string]bool
	logins   *limiter
	collects *limiter
	zone     atomic.Pointer[time.Location] // when a day starts, set in the back office
	wake     chan struct{}                 // a publication may have changed the settings
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "healthcheck" {
		res, err := http.Get("http://127.0.0.1:8080/healthz")
		if err != nil || res.StatusCode != http.StatusOK {
			os.Exit(1)
		}
		return
	}
	if err := run(); err != nil {
		slog.Error("stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	db, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer db.Close()
	for try := 0; ; try++ {
		if err = db.Ping(ctx); err == nil {
			break
		}
		if try == 20 {
			return err
		}
		time.Sleep(time.Second)
	}
	if _, err := db.Exec(ctx, schema); err != nil {
		return err
	}

	site := strings.TrimRight(env("SITE_URL", "http://localhost:3000"), "/")
	s := &server{
		db: db, site: site, wake: make(chan struct{}, 1),
		mediaDir: env("MEDIA_DIR", "/data/media"),
		secure:   env("COOKIE_SECURE", "true") == "true",
		origins:  map[string]bool{site: true},
		logins:   newLimiter(5, 15*time.Minute),
		collects: newLimiter(120, time.Minute),
	}
	s.zone.Store(time.UTC)
	if extra := os.Getenv("EXTRA_ORIGIN"); extra != "" {
		s.origins[extra] = true
	}
	if err := os.MkdirAll(s.mediaDir, 0o755); err != nil {
		return err
	}
	if len(os.Args) > 2 && os.Args[1] == "set-password" {
		return s.setPasswordFromStdin(ctx, os.Args[2])
	}
	if err := s.seed(ctx); err != nil {
		return err
	}
	if _, err := s.readSettings(ctx); err != nil {
		return err
	}
	go s.daily(ctx)

	srv := &http.Server{
		Addr: env("LISTEN", ":8080"), Handler: s.routes(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}
	go func() {
		<-ctx.Done()
		off, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(off)
	}()
	slog.Info("listening", "addr", srv.Addr)
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
