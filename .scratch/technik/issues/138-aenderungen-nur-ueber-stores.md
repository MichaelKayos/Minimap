# 138: Änderungen am Backend nur über Stores

**What to build:** Stores rufen `api.…` an 67 Stellen, Komponenten an 79 (30 von 185 Dateien). Stoppen, Fortsetzen und Umbenennen gehen über einen Store, Archivieren nicht; drei Dialoge des Boards schreiben direkt. Es gibt keine Regel.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Regel: Eine Komponente ruft `api` nur zum Lesen für sich selbst und für Fensterdinge (Menü zeigen, Fokus); alles, was Daten ändert, geht über einen Store.
- Ausreißer: `SessionTree.vue:544` (`sessions.archive`), `workflow/NewTicketDialog.vue:112`, `NewFeatureDialog.vue:106`, `EditFeatureDialog.vue:73`.
- `api.app.environment()` wird dreimal geholt (`App.vue:39`, `NewSessionDialog.vue:89`, `WorkflowConfigDialog.vue:53`): einmal, in einem Store.
- Lint: In `src/renderer/src/components/**` sind die ändernden Einträge des Vertrags verboten. Die Liste kommt aus dem Vertrag (alle Anfragen und Nachrichten außer einer kurzen Erlaubnisliste), damit sie nicht von Hand gepflegt wird.

## Abnahmekriterien

- [ ] Die vier Ausreißer gehen über einen Store.
- [ ] Die Lint-Regel meldet einen ändernden `api`-Aufruf in einer Komponente (Test).
- [ ] Die Zahlen vorher und nachher stehen unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
