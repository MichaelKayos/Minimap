# 137: Overlay-Stapel, `useWindowKey` und eine Basis für Dialoge

**What to build:** Rund 17 Schalter „offen“ in vier Stores, neun `keydown`-Zuhörer am Fenster mit je eigenem Schutz und acht Abfragen von `document.querySelector('dialog:modal')` entscheiden, wer eine Taste bekommt. Zehn `<dialog>`-Hüllen, davon acht von Hand gebaut. Ein Stapel der offenen Overlays ersetzt das.

**Type:** task

**Blocked by:** app-rahmen/34

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Stellen: `stores/workflow.ts:280-286,366`, `stores/terminals.ts:210-234,1188` (Abfrage des DOM in einem Store).
- Ein Modul `overlays` (Stapel mit Kennung und Art); jeder Dialog, jedes Menü und jede Suche meldet sich an und ab.
- `useWindowKey(handler, { capture })`: meldet am Fenster an, fragt den Stapel und meldet mit dem Besitzer ab (`onScopeDispose`). Die neun Zuhörer nutzen es.
- Eine Dialog-Basis (aus `workflow/WorkflowDialog.vue`, das schon zehn Nutzer hat) für die acht von Hand gebauten; das Flag `answered` (`LinkQuestionDialog.vue:16`, `StopQuestionDialog.vue:17`, `QuitQuestionDialog.vue:18`, `workflow/StartQuestionDialog.vue:31`) steckt in der Basis.
- Natives `<dialog>` mit `showModal` bleibt.

## Abnahmekriterien

- [ ] Kein `document.querySelector('dialog:modal')` mehr in `src/renderer`.
- [ ] Kein `window.addEventListener('keydown', …)` außerhalb von `useWindowKey` (Lint-Test).
- [ ] Alle `<dialog>` nutzen die Basis.
- [ ] Test: Esc schließt nur das oberste Overlay, für jede Paarung aus Dialog, Menü, Suche und Leseansicht.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
