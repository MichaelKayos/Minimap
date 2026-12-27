---
stage: verify
---

# 56: Gemeinsame Ablage und Werthelfer der Aufrufe

**What to build:** Laden, Merken, Melden und Schreiben der gespeicherten Abweichungen gibt es einmal, ebenso das Auslesen von Werten und der eine Zugang zu Prompttexten.

**Type:** task

**Blocked by:** 53, 54, 55

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/prompts/index.ts:54-90`, `src/main/cli-calls/overrides.ts:143-186`, `src/main/cli-calls/programs.ts:64-105`; `cli-calls.json` wird zweimal gelesen und gemerkt.
- Auslesen von `CallValue`: `compose.ts:109`, `profile-loosening.ts:37`, `start-profiles.ts:40`, `template.ts:119`, `claude-runs.ts:358`, `codex.ts:33`, `profiles.ts:248`, `preview.ts:136`, `src/shared/autopilot/autopilot-profile.ts:37`.
- `src/shared/prompts/compose.ts:25-28` (`PromptText`, ohne Bausteine) neben `text-of.ts` (`PromptTextOf`).

## Abnahmekriterien

- [x] Ein Helfer für die Ablage; `cli-calls.json` hat einen Zwischenspeicher, eine kaputte Datei steht einmal im Protokoll, gescheitertes Schreiben auch bei Programmen.
  - Beleg: test · app/call-settings.test.ts, stored-file; cli-calls.json mit einem Stand · 8937986f4
  - Prüfung: standard · Unit-Test · manual
- [x] `textValue` und `listValue` in `values.ts` ersetzen die eigenen Fassungen.
  - Beleg: befehl · Suche nach eigenen Fassungen ohne Treffer · 8937986f4
  - Prüfung: standard · Suche im Code, bestehende Tests grün · manual
- [x] Turns von Claude und Antigravity füllen Bausteine in Prompttexten; `PromptText` und `defaultPromptText` sind entfernt.
  - Beleg: test · app/turn-texts.test.ts (beide Anbieter über den Zusammenbau) · 8937986f4
  - Prüfung: standard · Unit-Test mit Baustein in `turn.decision` · manual
- [x] Exporte ohne Nutzer außerhalb der Tests sind entfernt.
  - Beleg: befehl · npm run quality:change ohne neuen Befund · 8937986f4
  - Prüfung: standard · `npm run quality:change` · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 34b8db289, 92a854673, ffbf8d1f2, 18e0d6070, 7c58e114a, 004ef72f3, d293559ec. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - `cli-calls.json` hat keine Sperre zwischen Prozessen; der Autopilot der Kommandozeile schreibt sie nur beim Umzug alter Werte. Gescheitertes Schreiben steht als `cli-calls.write` im Protokoll.
