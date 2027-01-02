package main

import (
	"encoding/json"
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
