# 59: Summe der Abweichungen beim Beenden ins Protokoll

**What to build:** Beim Beenden der App schreibt das Protokoll der Abweichungen von Claude Code je Art einen Eintrag mit der Anzahl, ohne Inhalt, und nur, wenn es Abweichungen gab.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.11, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 17 im Gespräch nach Welle 5; [sessions/52](52-abweichungen-sichtbar.md) (Paket 5.8).

**Heute:** `createDeviationLog` (`src/main/sessions/deviation-log.ts:16-31`) zählt je Art in einer `Map` und schreibt nur beim ersten Fund einer Art einen Eintrag (`log.info('Abweichung von Claude Code', { kind, count })`); danach wird still gezählt. Die Summe geht beim Beenden verloren. Gebaut wird das Protokoll in `src/main/sessions/activity.ts:147`.

**Was:**
- Das Protokoll der Abweichungen bekommt einen Schritt für das Ende, der für jede Art mit Anzahl über 0 einen Eintrag schreibt (Art und Anzahl, kein Inhalt).
- Gab es keine Abweichung, schreibt es nichts.
- Keine neue Liste: Der Schritt hängt am vorhandenen Abbau der Aktivität (`dispose`, `activity.ts:353`). Ob dieser Abbau beim Beenden der App sicher läuft (Ablauf in `src/main/app/lifecycle.ts`), prüft das Paket zuerst und nennt es im Ticket.

## Abnahmekriterien

- [ ] Ein Test: Nach zwei Abweichungen einer Art und einer einer anderen schreibt das Ende genau zwei Einträge mit Art und Anzahl, ohne Inhalt.
- [ ] Ein Test: Ohne Abweichungen schreibt das Ende nichts.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
