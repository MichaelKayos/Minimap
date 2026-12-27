# 01: Kern, Ports und Adapter erfassen

**What to build:** Die Karte des Bausteins `specs/karte.md` anlegen: Verantwortung, Aufbau, Schnittstellen, Abläufe, Regeln, Kennzahlen, Schulden, laufende Änderungen und bestehende Tickets, dazu die Verbesserungstickets 02 bis 08.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab: `src/main/ports/`, `src/main/adapters/` und die Funktionen `environment`, `explorer`, `git`, `workflow`, `workflows`, `settings`, `setup`, `rename`, `browser`, `system-monitor`, `i18n`.
  - Beleg: manuell · Abschnitt „Aufbau“ mit je einer Zeile je Ordner, Kennzahlen je Ordner
- [x] Jeder Befund unter „Schulden und Reibung“ nennt `datei:zeile`.
  - Beleg: manuell · neun Befunde, jede Stelle im Code geöffnet und geprüft
- [x] Verbesserungstickets sind angelegt.
  - Beleg: manuell · Tickets 02 bis 08, nach Nutzen geordnet
- [x] Keine Doppelung mit bestehenden Tickets.
  - Beleg: manuell · offene Tickets aller Bereiche per grep gesichtet; verwandte stehen in der Karte unter „Bestehende Tickets zu diesem Baustein“, der Rest des BOM-Fehlers bleibt bei daten-und-persistenz/10

## Comments

- 2026-12-18: erfasst auf Stand `6b987b634` (`main`). PR #49 (`feature/erweiterungen`, `45972c53d`) ist nur unter „Laufende Änderungen“ berücksichtigt.
- 2026-12-18: Karte auf den gemergten Stand `94b02eb4a` nachgeführt: Abschnitt „Was PR #49 gebracht hat“, Zeilenangaben unter „Schulden und Reibung“ geprüft; kein Befund ist durch PR #49 erledigt.
