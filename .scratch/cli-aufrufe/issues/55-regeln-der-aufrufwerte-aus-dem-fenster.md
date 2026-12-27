---
stage: verify
---

# 55: Regeln der Aufrufwerte aus dem Fenster nach shared und main

**What to build:** Ob ein Wert lockert und was der abgesicherte Modus schreibt, entscheidet nicht mehr das Fenster.

**Type:** task

**Blocked by:** 50

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/renderer/src/settings/call-view.ts` (`LOOSENING`, `looseningOf`); Vorbild `src/shared/cli-calls/profile-loosening.ts`.
- `src/renderer/src/stores/cli-calls.ts:70-83`, `src/renderer/src/components/settings/ProviderClaudeSafeMode.vue`, `src/main/cli-calls/overrides.ts:158-200`.

## Abnahmekriterien

- [x] Die Regel der Lockerung steht am Eintrag des Katalogs; ein Richtlinieneintrag ohne Angabe scheitert im Test des Katalogs.
  - Beleg: test · shared/cli-calls/catalog.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual
- [x] Der abgesicherte Modus ist ein Schreibvorgang im Hauptprozess: alle Wege oder keiner, ein Ereignis; der Schalter zeigt auch einen gemischten Stand.
  - Beleg: test · cli-calls/overrides.test.ts, ProviderClaudeSafeMode.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test mit gescheitertem Schreiben, Komponententest · manual
- [x] „Gleich der Vorgabe heißt zurücksetzen“ gilt an einer Stelle für Werte und Profile.
  - Beleg: test · cli-calls/overrides.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual

## Comments

2026-12-23, Nutzerentscheidung: Auch `--restricted` („mehr Werkzeuge“) und `--no-chrome` („nutzt Chrome“) zeigen beim Entfernen die Folge.

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 1e8291a26, a5e190b0b, ed333f2ed. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - `mcp-config` der Quota-Abfrage von Claude gilt als nicht lockernd (`loosens: false`), auch wenn der Nutzer dort eigene Server einträgt.
