# 159: Windows-E2E wieder grün

**What to build:** Auf PR 20 scheitert „Electron E2E“ unter Windows seit dem 9. Dezember 2026, 10:36 Uhr, mit 4 von 109 Fällen (Raster mit zwanzig Sessions, Fortschritt beim Beenden, Startzeile der Diagnose, /rename aus dem Terminal); um 10:09 Uhr war der Lauf grün.

**Type:** bug

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.0a. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Auf PR 20 scheitert „Electron E2E“ unter Windows seit dem 9. Dezember 2026, 10:36 Uhr, mit 4 von 109 Fällen (Raster mit zwanzig Sessions, Fortschritt beim Beenden, Startzeile der Diagnose, /rename aus dem Terminal); um 10:09 Uhr war der Lauf grün.

## Entwurf

Bezug: keiner im Review; der Review hielt CI noch für blockiert. **Was:** Auf PR 20 scheitert „Electron E2E“ unter Windows seit dem Lauf vom 9. Dezember, 10:36 Uhr (um 10:09 Uhr grün) mit 4 von 109 Fällen: `05-raster-und-terminal:554` (Raster mit zwanzig Sessions), `07-terminal-anhaengen:201` (Fortschritt beim Beenden), `09-diagnose-und-menue:22` (Startzeile der Diagnose), `19-umbenennen:59` (`/rename` aus dem Terminal). Den auslösenden Commit zwischen den beiden Läufen eingrenzen, die Ursache beheben. Unter Linux lässt sich Windows nicht nachstellen: Belegt wird über CI. Dazu `technik/06` gegen den heutigen Stand prüfen (Läufe bei Push und Pull Request sind in GitHub belegt) und die Kriterien abhaken, die erfüllt sind.

## Abnahmekriterien

- [ ] Im Ticket stehen der auslösende Commit und die Ursache je Fall.
- [ ] „Electron E2E“ auf PR 20 ist unter Windows und macOS grün (Link zum Lauf im Ticket).
- [ ] `technik/06` ist mit Belegen aus GitHub aktualisiert und, wenn erfüllt, in der Prüfspalte.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
- 2026-12-09, Koordinator, Ausgangslage für das Eingrenzen:
  - Grün: Lauf vom 9. Dezember, 10:09 Uhr, auf `489e71c6`. Rot: 10:36 Uhr auf `86a04707` (Merge `fund/merge-origin`). Dazwischen 53 Commits (`git log 489e71c6..86a04707`), darunter zwei Merges von `origin/feature/new-areas-codebase-quality-session-templates`.
  - Rote Läufe danach: 11:18 Uhr `c95051cb` (ein Fall: `tests/e2e/minimap.e2e.mjs:2166`, noch vor der Teilung der E2E-Datei), 14:40 Uhr `9051c595`, 18:59 Uhr `90dec8f0` (die vier Fälle oben; Lauf 48380483050).
  - Verdächtig nach Betreff, nicht geprüft: `technik/129` (Lebenszyklus der Terminals, „Schließen meldet das Beenden vor dem Kill“: Fälle 07 und 19), `technik/151` (Startzeit im Protokoll: Fall 09 „genau eine Zeile start“), `technik/147` (Protokoll als Parameter).
