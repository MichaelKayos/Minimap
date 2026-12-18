# 01: Agenten-Anbindung erfassen

**What to build:** Die Karte des Bausteins Agenten-Anbindung unter `specs/karte.md` anlegen: Verantwortung, Aufbau, Schnittstellen, Abläufe, Regeln, Kennzahlen, Schulden mit Beleg und die Liste der bestehenden Tickets, dazu die Verbesserungstickets.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab (`src/main/sessions`, `terminal`, `claude-check`, `providers`, `autopilot`, `independent-review`, `agent-inbox`, `studio`, `host`; `src/shared/claude`, `claude-data`, `sessions`, `terminal`).
  - Beleg: manuell · jeder Ordner steht in „Aufbau“ und in „Kennzahlen“
- [x] Jeder Befund unter „Schulden und Reibung“ nennt `datei:zeile`.
  - Beleg: manuell · Zeilen beim Schreiben geöffnet und geprüft
- [x] Verbesserungstickets sind angelegt.
  - Beleg: manuell · Tickets 02 bis 07
- [x] Keine Doppelungen mit bestehenden Tickets.
  - Beleg: manuell · offene Tickets aller Bereiche per grep gesichtet; Bezüge unter „Bestehende Tickets zu diesem Baustein“

## Comments

- 2026-12-18: erfasst auf Stand `6b987b634` (main).
