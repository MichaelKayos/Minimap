# 01: Oberflächen-Architektur erfassen

**What to build:** Die Karte des Bausteins `specs/karte.md` anlegen: Verantwortung, Aufbau, Schnittstellen, Abläufe, Leitplanken, Erweiterungspunkte, Kennzahlen, Schulden, laufende Änderungen und bestehende Tickets der Oberfläche unter `src/renderer/src/`.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab (Einstieg, `app/`, `stores/`, `composables/`, `components/`, alle Ordner reiner Module, `styles/`, `assets/`, Sprache, Ladeschritte, `scripts/clickdummy/`).
  - Beleg: manuell · Abschnitt „Aufbau“ listet jeden Ordner unter `src/renderer/src/` mit Dateien und Zeilen
- [x] Jeder Befund unter „Schulden und Reibung“ nennt `datei:zeile`.
  - Beleg: manuell · jede Zeile beim Schreiben geöffnet und gegen den Stand geprüft
- [x] Verbesserungstickets sind angelegt (02 bis 08).
  - Beleg: manuell · sieben Tickets unter `issues/`, nach Nutzen geordnet
- [x] Keine Doppelungen mit bestehenden Tickets; verwandte offene Tickets stehen in der Karte unter „Bestehende Tickets zu diesem Baustein“.
  - Beleg: manuell · offene Tickets aller Bereiche per grep gesichtet; oberflaechen-architektur/11, architecture/97 und user-interface/20 verwiesen statt doppelt angelegt

## Comments

- 2026-12-18: erfasst auf Stand `6b987b634` (`origin/main`). PR #49 (`feature/erweiterungen`) ist in der Karte unter „Laufende Änderungen“ beschrieben, nicht eingearbeitet.
- 2026-12-18: Karte auf den gemergten Stand `94b02eb4a` nachgeführt: Abschnitt „Was PR #49 gebracht hat“, Zeilenangaben unter „Schulden und Reibung“ geprüft; kein Befund ist durch PR #49 erledigt, die offene Frage zu den Seiten der Erweiterungen ist beantwortet.
