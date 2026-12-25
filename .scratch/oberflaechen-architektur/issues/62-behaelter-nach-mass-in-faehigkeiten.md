# 62: Behälter nach Maß: die letzten drei und der leere Durchreicher

**What to build:** Arbeitsstände, Projektkarte und Workflows lesen ihre Beiträge nach Maß als Fähigkeit, und `frame/plugin-slots.ts` reicht keinen mehr durch.

**Type:** task

**Blocked by:** 13, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 79, 80, 81, 82, erweiterungen/86

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 6 · Entscheidungen 20, 48, 76, 88, 122

**Anforderungen:** A7

**Umfang:** `work-contexts.worktree-group` (einer), `project-map.studio` (einer), `workflows.autopilots` (viele, mit den Teilen `templates` und `stack` aus Pull Request #369). Geteilt am 25.12.2026 nach der Tabelle „Ziel je Art von Beitrag“ im Plan: Einstellungen 79, Sessions 80, Board 81, Design-Studio 82.

**Geteilte Dateien:** `src/renderer/src/plugins/define.ts`, `frame/plugin-slots.ts`, Store `plugin-slots` (45 Importeure unter `src`, 21 Testdateien).
**Hinweis (Entscheidung 76):** erweiterungen/86 aus Pull Request #369 macht `studioFrame` zur Fähigkeit und `openQuestion` zur Operation `inbox.question.show`. Dieses Ticket baut nach dem Abgleich.


## Abnahmekriterien

- [ ] Die drei Fähigkeiten stehen im Katalog, nach dem Muster `design-studio.tabs`, und ihr Bereich liest sie über den Store `capabilities`.
  - Prüfung: standard · Bestehende Tests der drei Bereiche grün · test
- [ ] `plugins/define.ts` enthält keinen Beitrag nach Maß mehr: Jede Art mit dem Ziel „Fähigkeit“ oder „entfällt“ ist dort gestrichen.
  - Prüfung: standard · Tabelle „Ziel je Art von Beitrag“ gegen den Code abgeglichen · manual
- [ ] Kein Bereich importiert mehr den Store `plugin-slots`; seine Zeilen sind aus den Listen von Ticket 18 gestrichen. `rightBars` und `pageAside` sind durch `views` ersetzt.
  - Prüfung: standard · Diff der Listen zeigt nur Streichungen · test
- [ ] `frame/plugin-slots.ts` importiert keinen Typ eines Fachbereichs.
  - Prüfung: standard · Importe der Datei in Bereiche: 0 · manual
- [ ] Die Zeile `src/renderer/src/frame/plugin-slots.ts` → `src/shared/workflows/autopilot-template.ts` steht nicht mehr in `scripts/quality/app-frame/imports/workflows.txt`, die Zahl in der ersten Zeile ist mitgesunken (Entscheidungen 80, 91 und 122).
  - Prüfung: standard · Diff der Ausgangsliste, `rahmen-liste.test.ts` grün · test
- [ ] Alle in 62 und 79 bis 82 angelegten Fähigkeiten stehen in `OFFERED_BY` auf `core`: Ein Manifest, das eine anbietet, wird abgelehnt; die fünf offenen bleiben offen (Entscheidung 88).
  - Prüfung: standard · Unit-Test über alle Namen des Katalogs · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidungen 95 und 116).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe außer den genannten · manual

Ausnahmen von der Testregel (Zeilen nach dem Stand `76be9f239`, beim Bau neu abgleichen):

- `tests/unit/renderer/src/plugins/git.node.test.ts` (26, 48), `slots.node.test.ts` (112, 115), `design-studio.node.test.ts` (27) und `plugin-page-aside.test.ts`: Die Namen `rightBars` und `pageAside` entfallen, derselbe Fall prüft danach die Ansicht mit Region `right`.
- Weitere Zeilen zu den drei Fähigkeiten trägt dieses Ticket hier ein; der Nutzer bestätigt sie vor der Änderung.

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, berichtigt nach dem Merge von #79 (MAIN333-2), gezählt auf `a8a312c26`: `plugins/define.ts` hat 28 Arten von Beiträgen statt 25, 14 davon nach Maß statt 11. Neu sind drei; jede liest genau ein Bereich, der Rahmen reicht sie nur durch (Entscheidung 20, A7):
  - `autopilotTemplates` (#333): bietet Pull Requests an, liest nur Workflows (`composables/use-autopilot-templates.ts` für `AutopilotList.vue`).
  - `autopilotStack` (#333): bietet Pull Requests an, liest nur Workflows (`components/workflows/autopilots/AutopilotList.vue`).
  - `boardEditor` (#79): bietet die Canvas an, liest nur das Whiteboard (`components/whiteboard/WhiteboardHost.vue`, `composables/use-whiteboard-to-editor.ts`, „Im Editor öffnen“).
  - Kriterien sagen „jede Art aus `define.ts`“ statt einer Zahl (Entscheidung 94). Der Entwurf entstand vor #79; `boardEditor` ist dort nachgetragen als Fähigkeit `whiteboard.board-editor`, einer (von der Sitzung, noch nicht einzeln bestätigt).
  - **Aufgefallen, nicht geändert:** Drei der bisherigen elf haben mehr als einen Leser: `ticketHints` (Board und Vorschau), `terminalSession` (`SessionPluginEntry.vue` und `use-session-terminal.ts`) und `studioFrame` (Design-Studio, Interaktionen und Browser, dazu `composables/use-right-draft.ts` und der Rahmen in `stores/right-sidebar.ts`). `settingsGroup` liest nur `SettingsSection.vue`, steht aber nicht bei den nach Maß. Ob sie nach A7 dazugehören, sagt der Entwurf unter „Ziel je Art von Beitrag“.
- 2026-12-25, nach Ticket 13 auf den Rest beschränkt, `needs-info` aufgehoben; Kriterium 3 nach Entscheidung 88 neu gefasst, weil fünf Fähigkeiten Nutzern schon offenstehen.
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25: `boardEditor` (#79) wird die Fähigkeit `whiteboard.board-editor` mit genau einem Anbieter, der Canvas. Das folgt aus dem Plan `app-rahmen-als-huelle.md`, Abschnitt „Ziel je Art von Beitrag“: Behälter nach Maß werden in diesem Ticket Fähigkeiten, `autopilotTemplates` ist derselbe Fall. Der Nutzer wird darüber informiert und kann widersprechen.
- 2026-12-25, Entscheidung 122: Das Kriterium zu `autopilot-template.ts` kommt aus Ticket 21. Ist die Zeile dort schon gefallen, ist es damit erfüllt.
