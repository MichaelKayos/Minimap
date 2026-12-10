# 50: `Failed('busy')` wird ein Ergebnis

**What to build:** Failed('busy') wird ein Ergebnis.

**Type:** task

**Blocked by:** [technik/175](../../technik/issues/175-terminals-teilen-follow-workflow-write-queue.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.5, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Smell aus dem Standards-Review nach Welle 2; Muster aus 2.12 (technik/173). **Was:** Die sechs `throw new Failed('busy', …)` (`terminals.ts` 2, `rename/index.ts` 4; in `setup/setup.ts` steht heute keine mehr) werden `{ ok: false, failure }` mit `FailureKind` `busy`. Die Aufrufer und Routen reichen das Ergebnis durch; die Oberfläche zeigt denselben Satz wie heute.

## Abnahmekriterien

- [ ] Kein `Failed('busy'` in `src` (Suche).
- [ ] Je Stelle ein Test, der das Ergebnis prüft statt einer Ausnahme; die Oberfläche zeigt denselben Text (ein Test der Oberfläche für das Umbenennen).
- [ ] E2E `19-umbenennen` und `07-terminal-anhaengen` unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, Teilstand (Schritt 1): In `src/main/rename/index.ts` sind die vier `Failed('busy', …)` Ergebnisse: `typeRename` und `renameEnded` liefern `Failure | undefined`, `blockedBy` ein `Failure`, neuer Helfer `busy`; `renameSession` macht daraus `{ ok: false, failure }`. Die Antwort von `renameSession` war schon ein Ergebnis, Vertrag, Routen und Oberfläche bleiben, der Satz ist derselbe. Geprüft: `npx vitest run --project node tests/unit/main/rename` (35 grün, die `busy`-Fälle prüfen schon das Ergebnis), `npm run typecheck`, `npm run lint`. Nicht geprüft: `npm run check`, E2E 19 und 07. Kriterien bleiben offen.
- Offen (Schritt 2, `opus`): Die zwei `Failed('busy')` in `src/main/terminal/terminals.ts` (`attachTerminal`, `closeTerminal`). Dafür müssen `terminal.attach` (heute `v.boolean()`) und `sessions.stop` (heute `v.boolean()`) ganz auf `{ ok: true, … } | { ok: false, failure }` umgestellt werden, samt `elsewhere` und `cli-failed` (`halt`, `stopRunning`, `stopSession`, `stopFromWindow`, `quit.ts` `stopAll`, `TerminalPane.vue`, `attach-outcome.ts`, Tests, E2E 07 und 19). Das ändert den Vertrag zweier Einträge; deshalb nicht in Schritt 1.
