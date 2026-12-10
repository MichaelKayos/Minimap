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
