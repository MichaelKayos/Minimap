# 126: `followValue`: ein Weg für „Anfangswert holen, dann folgen“

**What to build:** „Anfangswert holen, dann den Ereignissen folgen“ ist in der Oberfläche auf vier Arten geschrieben, eine davon ohne Schutz. Ohne zugesicherte Reihenfolge zwischen Antwort und Ereignis kann dort ein alter Stand einen neueren überschreiben.

**Type:** task

**Blocked by:** 116

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Die vier Arten: Schalter (`stores/sessions.ts:41-50`, `sidebar.ts:32-41`, `startup.ts:79-88`, `StartPage.vue:69`), `??=` (`setup/ProjectSetup.vue:30`), ohne Schutz (`stores/workflow.ts:446-458` viermal, `NewSessionCard.vue:49-52`), Anfrage vor dem Abonnieren (`stores/editing.ts:196-197`).
- `followValue(subscribe, request, apply)` neben `createApi` in `src/shared/contract/`: abonniert zuerst, fragt dann, verwirft die Antwort, wenn schon ein Ereignis kam, und gibt das Abmelden zurück.
- Stände, die als Ganzes kommen (Sessions, Board, Explorer-Ordner), tragen einen Zähler `revision`; `followValue` nimmt nur neuere an.
- Alle genannten Stellen nutzen den Helfer.

## Abnahmekriterien

- [ ] Test: Antwort nach Ereignis wird verworfen; Ereignis mit älterer `revision` wird verworfen.
- [ ] Keine der genannten Stellen hat einen eigenen Schutz mehr.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
