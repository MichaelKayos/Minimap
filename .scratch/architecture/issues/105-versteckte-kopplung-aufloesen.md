---
stage: verify
---

# 105: Versteckte Kopplung auflösen: drei Paare, die immer zusammen geändert werden

**Früher:** `codebase-quality/69`

**What to build:** fallow meldet 95 Paare von Dateien, die zusammen geändert werden, ohne einander zu importieren. Die meisten sind erwartbar (die Kataloge `de` und `en`). Drei Paare teilen Logik, die an einer Stelle stehen sollte.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- `ArchiveList.vue` mit `EndedList.vue` (86 %): eine Liste mit zwei Quellen.
- `workflow/NewFeatureDialog.vue` mit `NewTicketDialog.vue` (67 %): gemeinsames Formular-Modul neben `template-form.ts`.
- `workflow/TicketDetails.vue` mit `TicketState.vue` (75 %) und mit `shared/workflow/board.ts` (71 %): die Ableitung des Zustands in ein Modul.
- Je Paar: `fallow dupes --trace` und `fallow inspect --file` ansehen, das Gemeinsame herausziehen, Tests mitnehmen.
- Nicht Teil: `main/index.ts` mit `preload/index.ts` (80 %) ist Geschichte aus der Zeit vor `createApi`.

## Abnahmekriterien

- [x] Je Paar steht das Gemeinsame in einem Modul, das beide importieren.
- [x] Was herausgezogen wurde, steht unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- 2026-12-09, umgesetzt. `VITEST_MAX_WORKERS=1 npm run check` Exit 0; `npm run quality:change -- --base feature/fundament`: „No introduced issues in 10 changed files“. Nur Linux geprüft, nichts für Windows oder macOS, kein E2E.
- Herausgezogen, je Paar:
  - `ArchiveList.vue` / `EndedList.vue`: Die Liste mit zwei Quellen steht schon in `SessionListPage.vue` und `SessionListLabel.vue`. Übrig war die gleiche Gestaltung des Knopfes `.title` (Schrift, Farbe, Fläche, Rand, Zeiger), zweimal im Scoped-CSS. Sie steht jetzt in `components/session-list-title.css` (Muster wie `choice-list.css`); Maße und Abstand setzt jede Liste weiter selbst, weil sie sich unterscheiden (Raster mit Pfeil gegen Zeile mit Knöpfen).
  - `NewFeatureDialog.vue` / `NewTicketDialog.vue`: Neu `composables/use-create-start.ts` (`useCreateStart(entry, startSession)`) mit `startNow` (Haken ohne bereites Claude Code aus, app-rahmen/32), `template`, `withTemplate`, `picker`, `alt` und `choiceOf` (Wahl: Auswahl, Alt+Klick „Mit Optionen“ oder Standard). Beide Dialoge nutzen es; `alt-submit.ts` zog dafür nach `src/renderer/src/alt-submit.ts` (samt Test nach `tests/unit/renderer/src/`), weil ein Composable keine Komponentenzone importieren darf (fallow-Grenze `renderer` → `renderer-components`). `template-form.ts` gehört nicht zu diesem Paar: Es ist das Formular der Vorlagen, nicht das der Anlegen-Dialoge; `new-feature-form.ts` und `new-ticket-form.ts` teilen schon Logik mit den Dialogen und blieben unverändert.
  - `TicketDetails.vue` / `TicketState.vue`: Neu `useNextSession(ticket, off?)` in `ticket-next-step.ts`: der nächste Start des Tickets (`workflow.nextStart`) und die dazu verknüpfte volle Session (`nextSession`). `TicketState.vue` und `useTicketNextStep` (also die Details) leiten beides jetzt am selben Ort ab. Die Entscheidung selbst (`cardState`, `ticketStateWord`) stand schon in `ticket-view.ts` und `ticket-state.ts`.
- `shared/workflow/board.ts` (71 %): Kein weiteres Gemeinsames gefunden. `TicketState.vue` nutzt dort `blockerLabel`, `ticket-next-step.ts` `closeRefusal`; beides sind bereits Importe einer gemeinsamen Quelle, keine doppelte Logik. Der Entwurf stimmte hier nur noch zum Teil: Die Ableitung des Zustands war schon in `ticket-view.ts` und `ticket-state.ts` ausgelagert.
- Einstieg (`fallow list --entry-weight`): vorher 1 253 951 Bytes, nachher 1 254 077 (+126); Grenze 1 254 643, Budget unverändert. Der neue Composable mit seinem Kopfkommentar wiegt mehr als das, was aus den Dialogen entfiel.
- `fallow` meldet das Paar `NewTicketDialog.vue` mit `NewFeatureDialog.vue` (64 %) weiter als verstecktes Coupling; es kommt aus der Änderungsgeschichte und verschwindet erst mit der Zeit. Wo es keinen Import gibt, teilen beide nun `use-create-start.ts`.
- Nicht geändert, aufgefallen: `NewTicketDialog.vue` und `NewFeatureDialog.vue` haben weiter je eigenes Markup für den Split-Button und den Haken; das Markup zusammenzulegen wäre eine eigene Änderung der Oberfläche.
- 2026-12-09, Review: Alle Kriterien geprüft und erfüllt. (1) Die Liste mit zwei Quellen stand schon in `SessionListPage.vue`; übrig war nur die Gestaltung von `.title`, jetzt in `session-list-title.css`, das beide importieren. Die Klassen `.archive`/`.ended` stehen nur auf den beiden Listen, keine Überschneidung mit den Scoped-Regeln. (2) `use-create-start.ts` übernimmt Haken, Vorlage, Split-Button und Alt+Klick unverändert; `alt-submit.ts` liegt wegen der Zonen-Grenze richtig unter `src/renderer/src`. (3) `useNextSession` liegt zu Recht neben `useTicketNextStep` in `components/workflow/`, denn es braucht `nextSession` aus `ticket-view.ts` (ein Composable dürfte das nicht importieren); Verhalten gleich (`openFirst` wie vorher). Gezielte Unit-Tests (68 Dateien, 692 Tests), Typecheck und Lint der geänderten Dateien grün; E2E der Welle grün. Keine Unterdrückungen, kein Budget angehoben.
