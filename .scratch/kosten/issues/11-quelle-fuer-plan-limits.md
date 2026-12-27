---
description: "Woher bekommt Minimap Session- und Wochen-Limit des Abos, ohne Hooks und ohne die Konfiguration von Claude Code zu ändern?"
---

# 11: Quelle für Session- und Wochen-Limit klären

**What to build:** Klären, woher Minimap den Verbrauch des Session-Limits (5 Stunden) und des Wochen-Limits eines Abos samt Zeitpunkt des Zurücksetzens lesen kann. Die Fußzeile eines Feldes ([sessions/65](../../sessions/issues/65-kopfzeile-einzeilig-fusszeile.md)) spiegelt diese Zahlen aus der Statuszeile von Claude Code.

**Type:** research

**Status:** needs-triage

## Abnahmekriterien

- [ ] Alle Orte sind geprüft, an denen Claude Code die Limits kennt: die Eingabe der Statuszeile (`rate_limits`), `/usage`, Transkripte, Dateien unter `~/.claude/`, Antworten und Kopfzeilen der API. Belegt mit Ausschnitten aus Claude Code 2.1.x unter Windows; macOS und Linux vermerkt, wenn nicht geprüft.
- [ ] Je Quelle ist festgehalten, ob Minimap sie lesen darf, ohne Hooks einzurichten, die Statuszeile zu ersetzen oder die Konfiguration von Claude Code zu ändern, und ohne eigene Anfragen mit den Zugangsdaten des Nutzers.
- [ ] Festgehalten ist, was bei mehreren Konten (`accountNumber`) und bei API-Schlüssel statt Abo gilt.
- [ ] Gibt es keine zulässige Quelle, steht das als Ergebnis da; die Fußzeile zeigt die Limits dann nicht (sessions/65, Entscheidung 5 in `sessions/specs/fusszeile.md`).
- [ ] Die Antwort steht unter `## Answer` und in `research/plan-limits-quellen.md`. Ticket sessions/65 ist danach angepasst.

## Comments

- 2026-12-18: Aus dem Clickdummy `sessions/fusszeile` (Nutzerentscheidung: Limits erst nach Recherche).
