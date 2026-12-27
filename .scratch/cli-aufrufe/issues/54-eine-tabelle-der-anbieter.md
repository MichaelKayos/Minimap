---
stage: verify
---

# 54: Eine Tabelle der Anbieter

**What to build:** Was ein Anbieter für Aufrufe ausmacht, steht in einer Tabelle; Listen und Typen leiten sich daraus ab. Ein neuer Anbieter ist ein Eintrag, seine Wege und sein Adapter.

**Type:** task

**Blocked by:** 52

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/shared/cli-calls/`: `types.ts:124`, `catalog.ts:12-18`, `overrides.ts:15-79`, `template.ts:25-62`, `extras.ts:15-25`, `path-calls.ts:23-49`, `start-profiles.ts:14-20`, `profile-loosening.ts:15-33`.
- `src/shared/contract/cli-calls.ts:22`, `src/renderer/src/settings/call-view.ts:14`, `src/main/adapters/agent-programs/index.ts`, `src/main/cli-calls/index.ts:106`.
- Regel „unbeaufsichtigt nie ohne Rückfragen“ doppelt: `cli-calls/preview.ts:133-138`, `src/main/adapters/claude-cli/index.ts:138-141`; Zyklus `cli-calls` ↔ `autopilot`.

## Abnahmekriterien

- [x] Programm, Sitzungsanbieter, Probe, Startwege, Aliasse und Versionsmuster stehen je Anbieter an einer Stelle; Auswahllisten und Vereinigungstypen sind abgeleitet.
  - Beleg: test · shared/cli-calls/providers.test.ts · 8937986f4
  - Prüfung: standard · Typprüfung, Suche im Code · manual
- [x] Was ein Weg an Vorlagenvariablen kennt und seine Werte für die Vorschau stehen am Weg im Katalog; ein fehlender Eintrag scheitert beim Übersetzen.
  - Beleg: test · providers.test.ts (@ts-expect-error, geprüft von npm run typecheck) · 8937986f4
  - Prüfung: standard · Typtest · manual
- [x] Die Regel für unbeaufsichtigte Wege ist eine Angabe am Weg, angewandt in einer Funktion für Vorschau und Start; kein Zyklus mehr.
  - Beleg: test · cli-calls/unattended.test.ts; fallow ohne Zyklus · 8937986f4
  - Prüfung: standard · Unit-Test, `fallow` · manual
- [x] Ein erfundener fünfter Anbieter im Test braucht nur Tabelle, Wege und Adapter; das Rezept nennt genau diese Schritte (offen aus 11 #2, 32).
  - Beleg: test · cli-calls/fifth-provider.test.ts; docs/howto/agent-provider.md · 8937986f4
  - Prüfung: standard · Test mit Fake-Anbieter, Rezept durchgespielt · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 6c4c806fa, 925002755, 3ef3199fc, 8c95c8302, 69a4b8123, b08ff8c5c, 7c44c1bbe, 729c5ecc6, 8937986f4. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Der erfundene Anbieter ersetzt Tabelle und Katalog im Test; die Namen im i18n-Katalog, die ein echter braucht, nennt das Rezept. Übrig: Der Clickdummy `.scratch/cli-aufrufe/prototype/aufruf/` führt eine eigene Liste der Anbieter.
