package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

const (
	cookieName  = "portfolio_admin"
	sessionLife = 30 * 24 * time.Hour
	minPassword = 12
)

// Compared when the address is unknown, so both answers take the same time.
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("nobody"), 12)

func (s *server) setPasswordFromStdin(ctx context.Context, email string) error {
	line, _ := bufio.NewReader(os.Stdin).ReadString('\n')
	password := strings.TrimRight(line, "\r\n")
	if len(password) < minPassword {
		return errors.New("12 characters at least")
	}
	return s.savePassword(ctx, email, password)
}

func (s *server) savePassword(ctx context.Context, email, password string) error {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `insert into admin (id, email, password_hash) values (1, $1, $2)
		on conflict (id) do update set email = $1, password_hash = $2, updated_at = now()`, strings.ToLower(email), string(hash))
	if err != nil {
		return err
	}
	_, err = s.db.Exec(ctx, `delete from session`)
	return err
}

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password string }
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in); err != nil {
		fail(w, http.StatusBadRequest, "Formulaire illisible.")
		return
	}
	if !s.logins.allow(clientIP(r)) {
		fail(w, http.StatusTooManyRequests, "Trop d'essais. Réessayez dans 15 minutes.")
		return
	}
	var hash string
	err := s.db.QueryRow(r.Context(), `select password_hash from admin where email = $1`, strings.ToLower(strings.TrimSpace(in.Email))).Scan(&hash)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		broken(w, err)
		return
	}
	stored := []byte(hash)
	if err != nil {
		stored = dummyHash
	}
	if bcrypt.CompareHashAndPassword(stored, []byte(in.Password)) != nil || err != nil {
		fail(w, http.StatusUnauthorized, "Adresse ou mot de passe incorrect.")
		return
	}
	s.logins.reset(clientIP(r))
	if err := s.openSession(w, r); err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]bool{"ok": true})
}

func (s *server) openSession(w http.ResponseWriter, r *http.Request) error {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return err
	}
	token := hex.EncodeToString(raw)
	sum := sha256.Sum256([]byte(token))
	until := time.Now().Add(sessionLife)
	if _, err := s.db.Exec(r.Context(), `insert into session (token_hash, expires_at) values ($1, $2)`, sum[:], until); err != nil {
		return err
	}
	http.SetCookie(w, &http.Cookie{
		Name: cookieName, Value: token, Path: "/admin", Expires: until,
		HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteStrictMode,
	})
	return nil
}

func (s *server) private(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(cookieName)
		if err != nil {
			fail(w, http.StatusUnauthorized, "Connectez-vous.")
			return
		}
		sum := sha256.Sum256([]byte(c.Value))
		var ok bool
		err = s.db.QueryRow(r.Context(), `select true from session where token_hash = $1 and expires_at > now()`, sum[:]).Scan(&ok)
		if err != nil {
			fail(w, http.StatusUnauthorized, "Connectez-vous.")
			return
		}
		next(w, r)
	}
}

func (s *server) logout(w http.ResponseWriter, r *http.Request) {
	c, _ := r.Cookie(cookieName)
	sum := sha256.Sum256([]byte(c.Value))
	if _, err := s.db.Exec(r.Context(), `delete from session where token_hash = $1`, sum[:]); err != nil {
		broken(w, err)
		return
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Path: "/admin", MaxAge: -1, HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteStrictMode})
	reply(w, map[string]bool{"ok": true})
}

func (s *server) me(w http.ResponseWriter, r *http.Request) {
	var email string
	if err := s.db.QueryRow(r.Context(), `select email from admin`).Scan(&email); err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]string{"email": email, "site": s.site})
}

func (s *server) changePassword(w http.ResponseWriter, r *http.Request) {
	var in struct{ Current, Next string }
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in); err != nil {
		fail(w, http.StatusBadRequest, "Formulaire illisible.")
		return
	}
	if len(in.Next) < minPassword || len(in.Next) > 72 {
		fail(w, http.StatusBadRequest, "Le nouveau mot de passe doit avoir entre 12 et 72 caractères.")
		return
	}
	var email, hash string
	if err := s.db.QueryRow(r.Context(), `select email, password_hash from admin`).Scan(&email, &hash); err != nil {
		broken(w, err)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(in.Current)) != nil {
		fail(w, http.StatusBadRequest, "Le mot de passe actuel est incorrect.")
		return
	}
	if err := s.savePassword(r.Context(), email, in.Next); err != nil {
		broken(w, err)
		return
	}
	if err := s.openSession(w, r); err != nil {
		broken(w, err)
		return
	}
	reply(w, map[string]bool{"ok": true})
}
