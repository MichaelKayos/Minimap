# 01: Prozesse und Zusammenbau erfassen

**What to build:** Die Karte `specs/karte.md` für den Baustein „Prozesse und Zusammenbau“ anlegen: Prozessmodell, Aufbau, Schnittstellen, Abläufe, Regeln, Kennzahlen, Schulden, laufende Änderungen und bestehende Tickets.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab: `src/main/index.ts`, `src/main/app/`, `src/main/lifecycle/`, `src/main/windows/`, `src/main/quit/`, `src/main/page/`, `src/main/menu/`, `src/main/diagnostics/`, `src/preload/`, `electron.vite.config.ts`, `electron-builder.yml`.
  - Beleg: manuell · Abschnitte „Prozessmodell“, „Aufbau“ und „Kennzahlen“ nennen jeden Ordner
- [x] Jeder Befund unter „Schulden und Reibung“ hat `datei:zeile`.
  - Beleg: manuell · zehn Befunde, jede Stelle geöffnet und Zeilennummer geprüft
- [x] Verbesserungstickets sind angelegt (02 bis 06).
  - Beleg: manuell · fünf Tickets aus den Befunden 1 bis 4, 6 und 8
- [x] Keine Doppelungen mit bestehenden Tickets; verwandte Tickets stehen in der Karte unter „Bestehende Tickets zu diesem Baustein“.
  - Beleg: manuell · offene Tickets aller Bereiche nach Start, Beenden, Fenster, Zusammenbau, Paket, Menü, Protokoll durchsucht; keines deckt 02 bis 06 ab

## Comments

- Erfasst am 2026-12-18 auf Stand 6b987b634.
