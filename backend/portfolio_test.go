package main

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func TestParseCalendar(t *testing.T) {
	page := `<td data-date="2026-12-01" id="contribution-day-component-2-48" data-level="4"></td>
<td data-date="2026-12-02" id="contribution-day-component-3-48"></td>
<td data-date="2026-12-03" id="contribution-day-component-4-48"></td>
<tool-tip for="contribution-day-component-2-48" class="x">1,204 contributions on December 1st.</tool-tip>
<tool-tip for="contribution-day-component-3-48" class="x">No contributions on December 2nd.</tool-tip>
<tool-tip for="contribution-day-component-4-48" class="x">1 contribution on December 3rd.</tool-tip>`
	got := parseCalendar(page)
	if got["2026-12-01"] != 1204 || got["2026-12-02"] != 0 || got["2026-12-03"] != 1 || len(got) != 3 {
		t.Fatalf("got %v", got)
	}
}

func TestShape(t *testing.T) {
	if err := checkShape(seedContent); err != nil {
		t.Fatal(err)
	}
	var both map[string]map[string]any
	if err := json.Unmarshal(seedContent, &both); err != nil {
		t.Fatal(err)
	}
	// Each language must have the shape of the other.
	var fr, en any = both["fr"], both["en"]
	if err := sameShape(fr, en, "en"); err != nil {
		t.Fatal(err)
	}
	if err := sameShape(en, fr, "fr"); err != nil {
		t.Fatal(err)
	}
	delete(both["fr"], "hero")
	bad, _ := json.Marshal(both)
	if checkShape(bad) == nil {
		t.Fatal("a missing block was accepted")
	}
}

func TestDescribe(t *testing.T) {
	d, b, o := describe("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1")
	if d != "Téléphone" || b != "Safari" || o != "iOS" {
		t.Fatal(d, b, o)
	}
	if !bots.MatchString("Googlebot/2.1") {
		t.Fatal("bot")
	}
}

func TestLimiter(t *testing.T) {
	l := newLimiter(2, 1<<40)
	if !l.allow("a") || !l.allow("a") || l.allow("a") || !l.allow("b") {
		t.Fatal("limit")
	}
}

func TestVisitorID(t *testing.T) {
	if !visitorID.MatchString("0123456789abcdef0123456789abcdef") {
		t.Fatal("a real identifier was refused")
	}
	for _, bad := range []string{"", "0123", "0123456789ABCDEF0123456789ABCDEF", "0123456789abcdef0123456789abcdef0"} {
		if visitorID.MatchString(bad) {
			t.Fatal("accepted", bad)
		}
	}
}

func TestComplete(t *testing.T) {
	var model, value any
	_ = json.Unmarshal([]byte(`{"a":{"b":"new","c":"new"},"list":[{"x":"1"}],"d":"new"}`), &model)
	_ = json.Unmarshal([]byte(`{"a":{"b":"mine"},"list":[],"extra":"kept"}`), &value)
	if !complete(model, value) || complete(model, value) {
		t.Fatal("completed once, and only once")
	}
	got, _ := json.Marshal(value)
	if string(got) != `{"a":{"b":"mine","c":"new"},"d":"new","extra":"kept","list":[]}` {
		t.Fatal(string(got))
	}
}

func TestValues(t *testing.T) {
	if err := checkValues(seedContent); err != nil {
		t.Fatal(err)
	}
	for path, bad := range map[string]any{"theme.accent": "red", "settings.githubUsername": "a/b", "settings.githubSince": "99", "settings.timeZone": "Mars/Base",
		"display.defaultLanguage": "de", "display.themes": "pink", "display.languages": []string{"en", "xx"}} {
		var site map[string]map[string]any
		_ = json.Unmarshal(seedContent, &site)
		part, field, _ := strings.Cut(path, ".")
		site[part][field] = bad
		data, _ := json.Marshal(site)
		if checkValues(data) == nil {
			t.Fatal("accepted", path, bad)
		}
	}
}

func TestLanguages(t *testing.T) {
	var site map[string]any
	_ = json.Unmarshal(seedContent, &site)
	site["de"] = blank(site["en"])
	site["display"].(map[string]any)["languages"] = []string{"en", "de"}
	data, _ := json.Marshal(site)
	if err := errors.Join(checkShape(data), checkValues(data)); err != nil {
		t.Fatal(err)
	}
	site["display"].(map[string]any)["languages"] = []string{"en", "ja"}
	if data, _ = json.Marshal(site); checkShape(data) == nil {
		t.Fatal("a language without texts was accepted")
	}
}
