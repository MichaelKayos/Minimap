---
stage: verify
---

# 48: `check:push` meldet eine veraltete Vorlage des Projekt-Kits

**What to build:** Wer vor dem Push `npm run check:push` ausführt, erfährt dort, dass `packages/project-kit/kit.mjs.txt` neu gebaut werden muss, nicht erst nach einer halben Stunde in der CI.

**Type:** task

**Status:** ready-for-agent

Auftrag des Nutzers vom 1. Januar 2027. Anlass: #474 änderte Lesefunktionen in `src/shared`, die das Kit bündelt; `check:push` war grün, die Unit-Tests der CI rot.

## Abnahmekriterien

- [x] `npm run kit:check` endet bei aktueller Vorlage mit 0, bei veralteter mit 1, nennt dann `npm run kit:build` und schreibt nichts.
  - Prüfung: standard · Aufruf mit beiden Ständen · manual
- [ ] `check:push` fährt die Prüfung immer, auch auf einem kleinen Rechner.
  - Prüfung: standard · Unit-Test · `tests/unit/scripts/check-push.test.ts`

## Comments
