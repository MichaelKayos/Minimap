---
stage: verify
---
# 59: Summe der Abweichungen beim Beenden ins Protokoll

**What to build:** Beim Beenden der App schreibt das Protokoll der Abweichungen von Claude Code je Art einen Eintrag mit der Anzahl, ohne Inhalt, und nur, wenn es Abweichungen gab.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 6.11, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 17 im Gespräch nach Welle 5; [sessions/52](52-abweichungen-sichtbar.md) (Paket 5.8).

**Heute:** `createDeviationLog` (`src/main/sessions/deviation-log.ts:16-31`) zählt je Art in einer `Map` und schreibt nur beim ersten Fund einer Art einen Eintrag (`log.info('Abweichung von Claude Code', { kind, count })`); danach wird still gezählt. Die Summe geht beim Beenden verloren. Gebaut wird das Protokoll in `src/main/sessions/activity.ts:147`.

**Was:**
- Das Protokoll der Abweichungen bekommt einen Schritt für das Ende, der für jede Art mit Anzahl über 0 einen Eintrag schreibt (Art und Anzahl, kein Inhalt).
- Gab es keine Abweichung, schreibt es nichts.
- Keine neue Liste: Der Schritt hängt am vorhandenen Abbau der Aktivität (`dispose`, `activity.ts:353`). Ob dieser Abbau beim Beenden der App sicher läuft (Ablauf in `src/main/app/lifecycle.ts`), prüft das Paket zuerst und nennt es im Ticket.

## Abnahmekriterien

- [x] Ein Test: Nach zwei Abweichungen einer Art und einer einer anderen schreibt das Ende genau zwei Einträge mit Art und Anzahl, ohne Inhalt.
- [x] Ein Test: Ohne Abweichungen schreibt das Ende nichts.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).

- 2026-12-10, umgesetzt (Kriterien nicht abgehakt, Prüfspalte folgt durch Review):
  - Änderung: `createDeviationLog` (`src/main/sessions/deviation-log.ts`) bekommt `writeTotals()`: je Art mit Anzahl über 0 ein Eintrag `Abweichungen von Claude Code insgesamt` mit `{ kind, count }`, danach ist die Zählung leer (zweiter Aufruf schreibt nichts). `dispose()` der Aktivität (`src/main/sessions/activity.ts`) ruft es auf. Keine neue Liste.
  - Beenden geprüft: `sessions` hängt per `own(sessions)` (`compose.ts:244`) am Zusammenbau; `quitSteps()` (`lifecycle.ts`) endet immer mit `dispose`, das `Sessions.dispose()` und damit `activity.dispose()` ruft. Der Schritt läuft also beim Beenden der App und bei einem Fehler beim Start (`failStart`). Nicht bei hartem Abbruch des Prozesses.
  - Tests (`tests/unit/main/sessions/deviation-log.test.ts`, am falschen Logger): zwei Arten, zwei Einträge mit Anzahl, kein Text aus der Session, doppeltes `dispose` schreibt nicht doppelt; ohne Abweichung kein Eintrag. `compose.test.ts` blieb unberührt.
  - Geprüft: `npm run check:fast` grün (90 Tests), `quality:change -- --base feature/fundament` ohne Fund. Nicht geprüft: `npm run check`, E2E (Speicherregel).
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterien 1 und 2 wie oben belegt (`deviation-log.test.ts`). Alle Kriterien abgehakt, in die Prüfspalte.
