# 01: Vertrag und IPC erfassen

**What to build:** Die Karte des Bausteins „Vertrag und IPC“ anlegen: Verantwortung, Aufbau, Schnittstellen, Abläufe, Leitplanken, Kennzahlen, Schulden mit Beleg, laufende Änderungen und die bestehenden Tickets, dazu Verbesserungstickets aus den Schulden.

**Type:** review

**Status:** ready-for-human

## Abnahmekriterien

- [x] Die Karte deckt alle Ordner des Umfangs ab: `src/shared/contract`, `src/main/ipc`, `src/main/ipc/routes`, `src/preload`, den Zugang `src/renderer/src/app/api.ts`, Fehler über IPC und den Weg der Ereignisse.
  - Beleg: manuell · specs/karte.md, Abschnitte Aufbau und Kennzahlen
- [x] Jeder Befund nennt `datei:zeile`.
  - Beleg: manuell · Abschnitt Schulden und Reibung, Zeilen geöffnet und geprüft
- [x] Verbesserungstickets sind angelegt.
  - Beleg: manuell · issues/02 bis issues/07
- [x] Keine Doppelungen mit bestehenden Tickets.
  - Beleg: manuell · grep über alle offenen Tickets unter .scratch; Treffer in der Karte unter Bestehende Tickets, Themen von PR #49 ausgelassen

## Comments

- Erfasst am 2026-12-18 auf Stand 6b987b634.
