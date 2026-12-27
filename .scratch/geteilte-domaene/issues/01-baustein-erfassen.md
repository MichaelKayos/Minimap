# 01: Geteilte Domänenlogik erfassen

**What to build:** Die Karte des Bausteins unter `specs/karte.md` anlegen: Verantwortung, Aufbau, Schnittstellen, Abläufe, Regeln, Kennzahlen, Schulden mit Beleg und die bestehenden Tickets, dazu die Verbesserungstickets 02 bis 08.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab (`workflow`, `workflows`, `git`, `autopilot`, `studio`, `agent-inbox`, `canvas`, `setup`, `i18n`, `util`, `system-monitor`, `rename`, `environment`, `explorer` und die losen Dateien).
  - Beleg: manuell · Tabelle „Aufbau“ nennt jeden Ordner mit Dateien und Zeilen
- [x] Jeder Befund nennt `datei:zeile`, und jede Stelle ist geöffnet und geprüft.
  - Beleg: manuell · S1 bis S11 mit Zeilen, gegen den Stand 6b987b634 nachgesehen
- [x] Verbesserungstickets sind angelegt, nach Nutzen geordnet, je eins für eine Session.
  - Beleg: manuell · Tickets 02 bis 08 unter `issues/`
- [x] Keine Doppelung mit bestehenden Tickets; verwandte sind in der Karte genannt.
  - Beleg: manuell · grep über `.scratch/*/issues/`; Abschnitt „Bestehende Tickets zu diesem Baustein“, Bezüge zu `architecture/94`, `architecture/106`, `daten-und-persistenz/10` in den Tickets

## Comments

- 2026-12-18, erfasst auf Stand `6b987b634` (origin/main). PR #49 (`feature/erweiterungen`) ist unter „Laufende Änderungen“ der Karte beschrieben.
- 2026-12-18: PR #49 ist gemergt (94b02eb4a). Die Karte beschreibt ihn jetzt unter „Was PR #49 gebracht hat“; die Verweise unter „Schulden und Reibung“ sind nachgeführt.
