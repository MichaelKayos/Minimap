---
stage: verify
---

# 58: Bug: Leerer Codex-Chat lässt sich nach dem Wiederöffnen vermutlich nicht fortsetzen

**What to build:** Ein Codex-Chat ohne Turn, der neu geöffnet oder nach einem Verbindungsverlust wieder verbunden wird, nimmt seine erste Nachricht an.

**Type:** bug

**Status:** ready-for-agent

Aus der Messung zu Q43 (`research/codex-thread-profil.md`, „Offen“): `thread/resume` auf einen Thread ohne Turn scheitert bei codex-cli 0.175.0 mit „no rollout found“. Für das Wiederöffnen ist das nicht gemessen; zuerst nachstellen.

## Einstiegspunkte (Stand 8937986f4)

- `src/main/adapters/codex/provider.ts`: `connect`, `follow`, `history`
- `local-runtime.test.ts`, Test `Q43: …`, nur mit `MINIMAP_LOCAL_CODEX=1`

## Abnahmekriterien

- [x] Das Wiederöffnen eines leeren Threads ist am echten App Server gemessen; das Ergebnis steht in `research/codex-thread-profil.md`.
  - Prüfung: standard · Test mit `MINIMAP_LOCAL_CODEX=1` · manual
  - Beleg: befehl · `MINIMAP_LOCAL_CODEX=1 npx vitest run local-runtime.test.ts`: 7 bestanden, codex-cli 0.175.0; Ergebnis in `research/codex-thread-profil.md` · 08114607d
- [x] Trifft der Fehler zu: Der leere Thread wird durch einen neuen mit denselben Werten ersetzt, und die erste Nachricht kommt an; ein Thread mit Verlauf wird nie ersetzt.
  - Prüfung: standard · Unit-Test, dazu der Test am echten Server · manual
  - Beleg: test · `native-first-message.test.ts` „fragt den Anbieter nur beim ersten Auftrag nach dem Thread“ grün in der CI · 08114607d
  - Beleg: test · `local-runtime.test.ts`, drei Fälle „58: …“ am echten App Server grün, einer mit Turn behält seinen Thread · 08114607d

## Comments

- 2026-12-23 (Nutzerentscheidung): wird in PR #348 gebaut.

- 2026-12-24 (PR #348, `08114607d`): `CI grün` (https://github.com/MichaelKayos/Minimap/actions/runs/51477096964), `npm run check:push` und `npm run quality:change` ohne Befund.

  Grenzen: Nach einer verlorenen Verbindung klickt der Nutzer im Chat weiterhin „Fortsetzen“. Chats, die der alte Fehler schon festgesetzt hat, bleiben es.
