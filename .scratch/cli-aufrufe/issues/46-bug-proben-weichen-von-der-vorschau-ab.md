---
stage: verify
---

# 46: Bug: Proben von Codex und Antigravity weichen von der Vorschau ab

**What to build:** Die Proben laufen mit genau dem Aufruf, den die Vorschau zeigt: mit Zusatzvariablen und mit Anbieter, Datum und Sprache als Vorlagenvariablen (ADR 0045, Q26).

**Type:** bug

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/adapters/gemini-provider/cli.ts:108-146`: nur `plan.args`, `plan.env` fällt weg; kein `template`.
- `src/main/adapters/codex/call.ts:24-29`, `src/main/adapters/agent-programs/index.ts:83-85`: kein `template`.
- `src/main/adapters/quota/codex.ts:29`: ohne die Abweichungen von `codex.probe`. Vorbild: `quota/index.ts:44`.

## Abnahmekriterien

- [x] Zusatzvariablen auf `antigravity.probe` gelten bei Anmeldung, Modellen, Version und Hilfe.
  - Beleg: test · probe-overrides.test.ts (Anmeldung, Modelle), agent-programs/probes.test.ts (Version, Hilfe) · 8937986f4
  - Prüfung: standard · Unit-Test mit Fake-Prozess, vorher rot · manual
- [x] `{{date}}` in einem Zusatzargument einer Probe ist beim Start derselbe Text wie in der Vorschau, für alle drei Anbieter.
  - Beleg: test · agent-programs/probes.test.ts (alle drei Anbieter), preview-agreement.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test: Plan der Vorschau gleich Plan des Starts · manual
- [x] Die Hilfeprobe der Codex-Quota nutzt die gespeicherten Abweichungen.
  - Beleg: test · quota/codex-probe.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 807798296, 7008f9ce9. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Die Vorschau prüft Zusatzargumente von `codex.probe` und `antigravity.probe` gegen die Hilfe, der Start der Probe nicht (`unchecked`: Die Hilfe ist selbst eine Probe). Das echte `agy` lief nie, es ist auf dem Rechner nicht installiert.
