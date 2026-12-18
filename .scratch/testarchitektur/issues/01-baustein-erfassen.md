# 01: Testarchitektur und Leitplanken erfassen

**What to build:** Die Karte des Bausteins unter `specs/karte.md` anlegen: Verantwortung, Aufbau, Schnittstellen, Abläufe, Leitplanken, Kennzahlen, Schulden, laufende Änderungen und die bestehenden Tickets, dazu Verbesserungstickets aus den Schulden.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab (`vitest*.config.ts`, `tests/unit`, `tests/fakes`, `tests/support`, Konformitätssuiten, `tests/lint`, `tests/e2e`, `tests/web`, `fixtures/`, ESLint, oxlint, fallow, `scripts/`, `.github/workflows`, Budget).
  - Beleg: manuell · Tabelle „Aufbau“ in specs/karte.md, je Ordner eine Zeile
- [x] Jeder Befund unter „Schulden und Reibung“ nennt `datei:zeile` oder eine gezählte Größe.
  - Beleg: manuell · Belege beim Schreiben geöffnet und Zeilen nachgezählt
- [x] Verbesserungstickets sind angelegt (02 bis 07).
  - Beleg: manuell · issues/02 bis issues/07
- [x] Keine Doppelung mit bestehenden Tickets; diese stehen in der Karte unter „Bestehende Tickets zu diesem Baustein“.
  - Beleg: manuell · offene Tickets aller Bereiche per grep gesichtet, 151 zugeordnet

## Comments

- 2026-12-18, erfasst auf Stand 6b987b634 (`origin/main`). Nur gelesen; keine Prüfläufe.
