# 01: Daten und Persistenz erfassen

**What to build:** Die Karte des Bausteins „Daten und Persistenz“ anlegen (`specs/karte.md`): was wo gespeichert wird, Schreib- und Leseregeln, Schulden mit Beleg, und daraus Verbesserungstickets.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner und Dateien des Umfangs aus `spec.md` ab (App-Daten, Einstellungen, Dateien im Projekt, Claude-Daten, Dateiwächter, Session-Speicher, Lesehilfen).
  - Beleg: manuell · Tabelle „Aufbau“ und Kennzahlen gegen den Umfang in spec.md abgeglichen
- [x] Jeder Befund unter „Schulden und Reibung“ nennt `datei:zeile`.
  - Beleg: manuell · elf Befunde, jede Stelle im Code geöffnet und geprüft
- [x] Die Verbesserungstickets sind angelegt, nach Nutzen geordnet.
  - Beleg: manuell · Tickets 02 bis 08
- [x] Keine Doppelung mit bestehenden Tickets; verwandte stehen unter „Bestehende Tickets zu diesem Baustein“.
  - Beleg: manuell · offene Tickets aller Bereiche per grep gesichtet, daten-und-persistenz/09 und daten-und-persistenz/10 sowie die Pläne agent-providers/08 und 09 verwiesen statt doppelt angelegt

## Comments

- 2026-12-18, erfasst auf Stand 6b987b634 (`main`); PR #49 (`feature/erweiterungen`) unter „Laufende Änderungen“ der Karte.
- 2026-12-18: PR #49 ist gemergt (94b02eb4a); die Karte beschreibt ihn jetzt unter „Was PR #49 gebracht hat“, die Verweise unter „Schulden und Reibung“ sind nachgeführt.
