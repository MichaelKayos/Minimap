---
stage: verify
---

# 62: Reste der Anbietertabelle: Modusnamen, Clickdummy, alte Namen

**What to build:** Keine Stelle erkennt einen Anbieter mehr am Anfang der Wegkennung oder an einer eigenen Liste.

**Type:** task

**Status:** ready-for-agent

Übrig aus 54.

## Einstiegspunkte (Stand 8937986f4)

- `src/renderer/src/settings/profile-view.ts`: `modeName` prüft `pathId.startsWith('antigravity.')`
- `.scratch/cli-aufrufe/prototype/aufruf/call-view.ts`: eigene `CALL_PROVIDERS`
- `.scratch/cli-aufrufe/spec.md` und die Tickets 14 und 17 nennen entfernte Exporte

## Abnahmekriterien

- [x] `modeName` nimmt die Namen der Modi über den Anbieter des Wegs aus dem Katalog.
  - Prüfung: standard · Unit-Test je Anbieter · manual
  - Beleg: test · `ProviderCallProfiles.test.ts` „bietet die Modi aus der Abbildung des Wegs, mit Namen aus dem Katalog (Q41)“ grün in der CI · 08114607d
- [x] Der Clickdummy nimmt die Liste aus `src/shared/cli-calls/providers.ts`.
  - Prüfung: standard · `npm run typecheck` · manual
  - Beleg: befehl · Typprüfung in `npm run check:push` bestanden · 08114607d
- [x] Die Spec nennt nur Exporte, die es gibt.
  - Prüfung: review · Suche im Code · manual
  - Beleg: manuell · Namen der Spec im Code gesucht und berichtigt (`1b64c1dd2`)

## Comments

- 2026-12-23 (Nutzerentscheidung): wird in PR #348 gebaut.

- 2026-12-24 (PR #348, `08114607d`): `CI grün` (https://github.com/MichaelKayos/Minimap/actions/runs/51477096964), `npm run check:push` und `npm run quality:change` ohne Befund.
