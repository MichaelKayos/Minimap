---
stage: verify
---
# 72: Daten des Ereignisses als Eingaben des Laufs

**What to build:** Ein Lauf kennt den Gegenstand, der ihn ausgelöst hat, etwa Nummer und Branch des Pull Requests.

**Type:** task

**Blocked by:** 70

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Eine Pflichteingabe, die der Auslöser liefert, verhindert die Aktivierung nicht mehr; jede andere weiterhin.
  - Prüfung: standard · Unit-Test · manual
- [x] Eine Eingabe nimmt nur ein Feld mit passendem Typ; „Prüfen“ meldet andere.
  - Prüfung: standard · Unit-Test · manual
- [x] Nachgeholte Ereignisse liefern dieselben Eingaben wie sofort empfangene.
  - Prüfung: standard · Unit-Test · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

23.12.2026 · Gebaut (491f13432 bis c727e36d6), Prüfung am Ende. Umgerechnet wird nichts: Die Nummer eines Pull Requests ist Text und passt nur in ein Textfeld. Fehlt beim Start ein nötiger Wert oder passt er nicht, setzt die Aktivierung mit `event-inputs` aus.

25.12.2026 · Fertig zur Prüfung. Echt gelaufen an Pull Request 349: Nummer und Branch kamen aus dem Ereignis. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
