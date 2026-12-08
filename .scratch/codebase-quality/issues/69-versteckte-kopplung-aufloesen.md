# 69: Versteckte Kopplung auflösen: drei Paare, die immer zusammen geändert werden

**What to build:** fallow meldet 95 Paare von Dateien, die zusammen geändert werden, ohne einander zu importieren. Die meisten sind erwartbar (die Kataloge `de` und `en`). Drei Paare teilen Logik, die an einer Stelle stehen sollte.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 4.

## Entwurf

- `ArchiveList.vue` mit `EndedList.vue` (86 %): eine Liste mit zwei Quellen.
- `workflow/NewFeatureDialog.vue` mit `NewTicketDialog.vue` (67 %): gemeinsames Formular-Modul neben `template-form.ts`.
- `workflow/TicketDetails.vue` mit `TicketState.vue` (75 %) und mit `shared/workflow/board.ts` (71 %): die Ableitung des Zustands in ein Modul.
- Je Paar: `fallow dupes --trace` und `fallow inspect --file` ansehen, das Gemeinsame herausziehen, Tests mitnehmen.
- Nicht Teil: `main/index.ts` mit `preload/index.ts` (80 %) ist Geschichte aus der Zeit vor `createApi`.

## Abnahmekriterien

- [ ] Je Paar steht das Gemeinsame in einem Modul, das beide importieren.
- [ ] Was herausgezogen wurde, steht unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
