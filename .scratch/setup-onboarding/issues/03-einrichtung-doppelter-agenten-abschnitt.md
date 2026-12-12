---
stage: verify
---

# 03: Einrichtung hängt einen zweiten Agenten-Abschnitt an

**Früher:** `app-rahmen/24`

**What to build:** Hat die `CLAUDE.md` schon einen Abschnitt „Agent skills“ ohne Minimap-Marker, hängt die Einrichtung trotzdem einen zweiten zwischen `<!-- minimap:start -->` und `<!-- minimap:end -->` an.

**Type:** bug

**Blocked by:** 02

**Status:** ready-for-agent

## Was passiert

Hat die `CLAUDE.md` schon einen Abschnitt „Agent skills“ ohne Minimap-Marker, hängt die Einrichtung trotzdem einen zweiten zwischen `<!-- minimap:start -->` und `<!-- minimap:end -->` an. Im Testlauf in diesem Repo stehen danach zwei fast gleiche Abschnitte in der `CLAUDE.md`, die sich widersprechen: Der alte sagt „grouped by product area“, der neue „grouped by feature“. `sectionStep` in `src/main/setup/plan.ts` erkennt nur die Marker.

## Was passieren sollte

Verweist die Agenten-Datei schon auf `docs/agents/` (oder hat einen Abschnitt „Agent skills“), überspringt die Einrichtung sie (`skipped`), und der Dialog zeigt sie unter „schon da“.

## Schritte zum Nachstellen

1. Dieses Repo auf 58c9055 öffnen, ohne `.minimap/setup.json`.
2. „Projekt einrichten …“ bestätigen.
3. `git diff CLAUDE.md` zeigt den zweiten Abschnitt.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und besteht nach der Behebung.
- [x] Die Schritte zeigen den Fehler nicht mehr.
- [x] Eine Agenten-Datei ohne Verweis auf `docs/agents/` bekommt den Abschnitt weiterhin.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: bestätigt, `sectionStep` (`src/main/setup/plan.ts`) prüft nur `SECTION_START`. Als Erkennung reicht ein Verweis auf `docs/agents/` in der Agenten-Datei; der Test gehört nach `plan.test.ts` (eine `CLAUDE.md` wie die dieses Repos auf 58c9055). 23 steht in der Nachprüfung auf demselben Branch, die Arbeit kann darauf aufsetzen.
- Umgesetzt 2026-12-08: `sectionStep` (`src/main/setup/plan.ts`) überspringt die Agenten-Datei auch, wenn sie `docs/agents/` nennt (`skipped`, im Dialog unter „schon da“). Eine Datei, die nur einen Abschnitt „Agent skills“ ohne Verweis hat, bekommt den Abschnitt weiterhin; der Verweis ist das sicherere Zeichen.
- Tests: `plan.test.ts` mit der `CLAUDE.md` dieses Repos auf 58c9055 (vor der Behebung rot), auch in CRLF und für `AGENTS.md`; eine Datei ohne Verweis bekommt den Abschnitt weiter (dazu der E2E-Fall „ergänzt eine vorhandene CLAUDE.md“).
- Schritte nachgestellt: Einrichtung auf einem Worktree von 58c9055 ohne `.minimap/setup.json`, `git diff CLAUDE.md` leer, `setup.json` führt `CLAUDE.md` als `skipped`. Über einen temporären Vitest-Lauf mit `runSetup`, nicht über die Oberfläche.
- Grenze: Geprüft wird nur die Agenten-Datei, die den Abschnitt bekäme. Gibt es `AGENTS.md` ohne Verweis und `CLAUDE.md` mit, bekommt `AGENTS.md` den Abschnitt.
- Nebenbei: `GLOSSARY.md` (Einrichtung) und `issue-tracker.md` nennen die Regel; der Eintrag im Glossar sagte noch „in der Sprache der App“ und nennt jetzt die Wahl im Dialog (setup-onboarding/05).

