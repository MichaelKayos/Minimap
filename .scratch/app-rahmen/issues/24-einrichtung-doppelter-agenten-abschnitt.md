# 24: Einrichtung hängt einen zweiten Agenten-Abschnitt an

**What to build:** Hat die `CLAUDE.md` schon einen Abschnitt „Agent skills“ ohne Minimap-Marker, hängt die Einrichtung trotzdem einen zweiten zwischen `<!-- minimap:start -->` und `<!-- minimap:end -->` an.

**Type:** bug

**Blocked by:** 23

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

- [ ] Ein Test stellt den Fehler nach und besteht nach der Behebung.
- [ ] Die Schritte zeigen den Fehler nicht mehr.
- [ ] Eine Agenten-Datei ohne Verweis auf `docs/agents/` bekommt den Abschnitt weiterhin.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: bestätigt, `sectionStep` (`src/main/setup/plan.ts`) prüft nur `SECTION_START`. Als Erkennung reicht ein Verweis auf `docs/agents/` in der Agenten-Datei; der Test gehört nach `plan.test.ts` (eine `CLAUDE.md` wie die dieses Repos auf 58c9055). 23 steht in der Nachprüfung auf demselben Branch, die Arbeit kann darauf aufsetzen.
