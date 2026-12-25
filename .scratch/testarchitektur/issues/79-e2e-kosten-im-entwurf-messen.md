# 79: Kosten der E2E im Entwurf an drei Pull Requests messen

**What to build:** Die Runner-Minuten der Linux-E2E im Entwurf (`auswahl: affected`, testarchitektur/65) sind an drei echten Entwurfs-PRs gemessen und in ADR 0023 statt der Schätzung eingetragen.

**Type:** task

**Status:** ready-for-agent

Aus [testarchitektur/65](65-e2e-bei-jedem-push-und-lokale-schleife.md), Kriterium 4: Der Nachtrag in ADR 0023 schätzt 5–11 Runner-Minuten je Push. Der Nutzer will die Messung später, an drei PRs nach dem Merge von PR #108.

## Abnahmekriterien

- [ ] Für drei Entwurfs-PRs stehen je Push die Runner-Minuten der Linux-E2E (Testbuild und Teile) und die Größe der Auswahl unter `## Comments`, aus den Jobzeiten von GitHub.
  - Prüfung: review · drei PRs mit Lauf-IDs · manual
- [ ] ADR 0023 nennt die gemessenen Kosten statt der Schätzung.
  - Prüfung: review · manual

## Comments

- 2026-12-23: Wird mit dem Umbau der Entwurfs-Suite gemessen ([Teststufen](../specs/teststufen.md), 99): Der Stand von heute kostet gesamt rund 90 Runner-Minuten je Push.
