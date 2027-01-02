package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"regexp"
	"slices"
	"strconv"
	"time"
)

// settings are the values of the back office this server itself needs.
type settings struct {
	GithubUsername, GithubSince, TimeZone string
}

var (
	githubName = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$`)
	hexColour  = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
)

// since is the first year to read, five years back when none is given.
func (c settings) since(now time.Time) int {
	if year, err := strconv.Atoi(c.GithubSince); err == nil && year >= 2008 && year <= now.Year() {
		return year
	}
	return now.Year() - 5
}

// readSettings takes the settings of the published content.
func (s *server) readSettings(ctx context.Context) (settings, error) {
	var data []byte
	var c settings
	err := s.db.QueryRow(ctx, `select data->'settings' from content_version order by id desc limit 1`).Scan(&data)
	if err != nil {
		return c, err
	}
	if err := json.Unmarshal(data, &c); err != nil {
		return c, err
	}
	if zone, err := time.LoadLocation(c.TimeZone); err == nil {
		s.zone.Store(zone)
	} else {
		slog.Warn("time zone", "error", err)
	}
	return c, nil
}

// display says what the site shows: its languages, its themes, its sections.
type display struct {
	Languages       []string `json:"languages"`
	DefaultLanguage string   `json:"defaultLanguage"`
	Themes          string   `json:"themes"`
	DefaultTheme    string   `json:"defaultTheme"`
}

// The languages a site can be read in, the same list as lib/languages.ts.
var languages = []string{"en", "zh", "hi", "es", "fr", "ar", "bn", "pt", "ru", "ur", "id", "de", "ja", "tr", "ko", "vi", "it", "pl"}

func (d display) check() error {
	if len(d.Languages) == 0 {
		return errors.New("il faut au moins une langue")
	}
	for i, l := range d.Languages {
		if !slices.Contains(languages, l) || slices.Contains(d.Languages[:i], l) {
			return errors.New("une langue est inconnue ou en double")
		}
	}
	if !slices.Contains(d.Languages, d.DefaultLanguage) {
		return errors.New("la langue par défaut doit faire partie des langues du site")
	}
	if !slices.Contains([]string{"both", "light", "dark"}, d.Themes) || !slices.Contains([]string{"system", "light", "dark"}, d.DefaultTheme) {
		return errors.New("le thème est inconnu")
	}
	return nil
}

func checkColours(value any) bool {
	switch v := value.(type) {
	case string:
		return hexColour.MatchString(v)
	case map[string]any:
		for _, sub := range v {
			if !checkColours(sub) {
				return false
			}
		}
		return true
	}
	return false
}

// checkValues refuses to put online a value the site or this server could not
// use. A draft may hold one while it is being typed.
func checkValues(data []byte) error {
	var c struct {
		Theme    map[string]any
		Settings settings
		Display  display
	}
	if err := json.Unmarshal(data, &c); err != nil {
		return errors.New("contenu illisible")
	}
	if !checkColours(c.Theme) {
		return errors.New("une couleur n'est pas au format #rrggbb")
	}
	if c.Settings.GithubUsername != "" && !githubName.MatchString(c.Settings.GithubUsername) {
		return errors.New("le compte GitHub est mal écrit")
	}
	if y := c.Settings.GithubSince; y != "" {
		if year, err := strconv.Atoi(y); err != nil || year < 2008 || year > time.Now().Year() {
			return errors.New("la première année GitHub doit être entre 2008 et cette année")
		}
	}
	if _, err := time.LoadLocation(c.Settings.TimeZone); err != nil {
		return errors.New("le fuseau horaire est inconnu (exemple : Europe/Paris)")
	}
	return c.Display.check()
}
