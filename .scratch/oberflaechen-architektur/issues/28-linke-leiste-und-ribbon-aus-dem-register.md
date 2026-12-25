# 28: Linke Leiste und Ribbon aus dem Register

**What to build:** Die Listen der linken Leiste sind Ansichten ihrer Erweiterung, und jeder Ribbon-Bereich kommt aus den Daten einer Erweiterung; der Rahmen kennt keine Liste der Kern-Bereiche mehr.

**Type:** task

**Blocked by:** 27, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 2 · Entscheidungen 1, 36, 58, 60, 124, 131

**Anforderungen:** A2, A4, A6, A21

**Geteilte Dateien:** `components/frame/SidePanel.vue`, `AppRibbon.vue`, `SidebarHeading.vue`, `frame/ribbon*.ts`, `frame/sidebar-lists.ts`, `src/shared/core-ribbon-areas.ts`, `src/shared/ribbon-areas.ts`.

## Abnahmekriterien

- [ ] `SidePanel.vue` zeigt die Liste eines Bereichs über `ViewHost`; `SidebarFeatureList.vue` und `SidebarReviewList.vue` liegen beim Board, `SidebarWorkflowList.vue` bei den Workflows; `frame/sidebar-activity-rows.ts` zieht mit aus dem Ordner des Rahmens.
  - Prüfung: standard · Importe von `SidePanel.vue` in Bereiche: 0 · manual
- [ ] Was im Kopf der Seitenleiste zu einer Ansicht gehört, bringt die Ansicht mit: `SidebarHeading.vue` importiert `sessions/SessionFilterMenu.vue` nicht mehr.
  - Prüfung: standard · Import entfällt; bestehende Tests des Filters grün · test
- [ ] Die Ribbon-Bereiche der Kern-Bereiche stehen in den Daten ihrer Erweiterung; `CORE_PLUGIN_RIBBON_AREAS` ist keine feste Liste von vier mehr. Die IDs der Bereiche bleiben.
  - Prüfung: standard · `tests/unit/shared/plugins/ribbon-areas.test.ts` grün, IDs unverändert · test
- [ ] `frame/ribbon-order.ts` nennt keinen Bereich mehr beim Namen. Wer eine frühere Vorgabe der Reihenfolge gespeichert hat, bekommt den Platz eines neuen Bereichs über einen allgemeinen Weg; eigene Reihenfolgen bleiben unverändert (Entscheidung 124).
  - Prüfung: standard · bestehende Tests der Reihenfolge unverändert grün; Unit-Test mit einem erfundenen neuen Bereich ohne Änderung an `frame/` · test
- [ ] Listen der linken Leiste aus dem Manifest einer Nutzer-Erweiterung stehen über denselben Weg im Register.
  - Prüfung: standard · Bestehende Tests der Nutzer-Listen grün · test
- [ ] Reihenfolge, Zähler und „Gehe zu“ verhalten sich wie vorher.
  - Prüfung: standard · E2E `--affected` und der Kern grün · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidungen 95 und 116).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe außer den genannten · manual

Ausnahmen von der Testregel (Zeilen nach dem Stand `76be9f239`, beim Bau neu abgleichen):

- `tests/unit/shared/plugins/ribbon-areas.test.ts`, Zeilen 36 bis 41: Der Fall zählt die Bereiche der Kern-Erweiterungen auf, dazu kommen die festen. Erwartet wird die um sie ergänzte Aufzählung; die Reihenfolge von `RIBBON_AREAS` darunter bleibt.
- Derselbe Test, Zeile 157: `workspace` steht ohne laufende Erweiterung. Das bleibt so: Eine feste Kern-Erweiterung gilt für `areaRuns` immer als laufend. Keine Ausnahme nötig.

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nachgetragen: `frame/sidebar-activity-rows.ts` blieb in Ticket 20 liegen, weil `SidebarWorkflowList.vue` es noch im Rahmen nutzt. Es nutzen Workflows und Agenten-Postfach; wohin es zieht, entscheidet sich mit diesem Ticket.
- 2026-12-25, Befund nach dem Merge von #79 (Whiteboards), nichts davon zurückgebaut:
  - `CORE_PLUGIN_RIBBON_AREAS` (`src/shared/core-ribbon-areas.ts:22`) hat mit `whiteboards` fünf Einträge, das Kriterium nennt noch vier. `CORE_RIBBON_AREAS` ist unverändert; der Bereich selbst kommt aus den Daten der Erweiterung `canvas`.
  - `src/renderer/src/frame/ribbon-order.ts:26` nennt `whiteboards` beim Namen, neben `projectMap` und `pull-requests`: Wer die frühere Vorgabe der Reihenfolge gespeichert hat, bekommt den neuen Platz. Jeder neue Bereich einer Erweiterung braucht so eine Zeile im Rahmen (A2, A14).
  - Die Daten eines Bereichs kennen jetzt `search` und `add.popup: 'dialog'` (`src/shared/plugins/define.ts:151`, `:156`), seine Liste `search` und `overviewLink` (`src/renderer/src/composables/use-plugin-lists.ts:13`, `:14`). Beides steht jeder Erweiterung offen, genutzt wird es nur von den Whiteboards.
  - Die Zeilen der Seitenleiste (`src/renderer/src/frame/sidebar-lists.ts:18`) haben eine feste Liste von Symbolen, um vier gewachsen; `RIBBON_ICONS` (`src/shared/search-icon.ts:39`) um `canvas`. Dazu können Listen Zweige, einen Knopf je Abschnitt und Abschnitte fester Höhe (`:38`, `:52`, `:59`).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Die Gliederung der Einstellungen steht links, solange die Seite offen ist, und der gewählte Bereich bleibt gemerkt; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Der Vertrag nennt dafür noch keinen Platz. Test: Einstellungen öffnen zeigt die Gliederung, Verlassen zeigt den vorigen Bereich, das Gemerkte ist unverändert.
- 2026-12-25, nach dem Merge von #336: `ribbon-order.ts` nennt auch `azure-devops` beim Namen, also vier Bereiche, und führt sechs frühere Vorgaben. `CORE_PLUGIN_RIBBON_AREAS` hat damit sechs Einträge. Das Kriterium zu Entscheidung 124 gilt für alle vier.
- 2026-12-25, Entscheidung 124: Kriterium zur Reihenfolge des Ribbons ergänzt. Vor #336 nannte `ribbon-order.ts` `whiteboards`, `projectMap` und `pull-requests`, seitdem auch `azure-devops`.
- 2026-12-25, Abgleich mit `main` ([Bericht](../../../docs/review/abgleich-main-inhalte-app-rahmen-2026-12-25.md)), vor dem Bau zu klären: Der Kopf der Seitenleiste trägt heute auch Lupe, „+“ (ein Klick vor dem Laden wartet) und den Namen als Rückweg, der vorher das offene Board fragt (`overviewLink`). Für den Rückweg hat der Vertrag keinen Platz, und kein Kriterium nennt die drei. `sidebar-heading.ts` und `sidebar-heading-actions.ts` nennen Bereiche beim Namen, seit #284 auch die Releases. Betroffene Tests nennt der Bericht; Ausnahmen bestätigt der Nutzer. #336 (Azure DevOps) bringt einen weiteren Bereich in `ribbon-order.ts` und `core-ribbon-areas.ts`.
- 2026-12-25, Entscheidung 131: Heißt der Ribbon-Bereich einer Nutzer-Erweiterung wie ihre Seite, bekommt er als Ansicht intern einen festen Zusatz; das Kriterium steht in Ticket 27.
