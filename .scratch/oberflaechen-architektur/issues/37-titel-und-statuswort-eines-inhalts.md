# 37: Titel und Statuswort eines Inhalts über den Vertrag

**What to build:** Der Rahmen bekommt Titel und Statuswort eines gezeigten Inhalts von dessen Ansicht, statt Wörter und Fakten der Bereiche zu importieren.

**Type:** task

**Blocked by:** 17, 35, 36

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 36, 60, 65

**Anforderungen:** A8, A16, A21

Betroffen nach der Nachzählung: 12 Importe von `sessions/status`, `sessions/session-facts` und `terminal/shell-facts` in `RightSidebarContent.vue` (3), `RightSidebarEmpty.vue` (2), `MovePaneDialog.vue` (1), `SidebarWorkspaceList.vue` (2) und `frame/pane-announcement.ts` (4).

## Abnahmekriterien

- [ ] Eine Ansicht meldet über den Vertrag den Titel und das Statuswort ihres Inhalts (Text und Art); der Rahmen zeichnet beides, und der Status steht immer auch als Wort da.
  - Prüfung: standard · Komponententest an der Probe-Ansicht: Titel und Statuswort erscheinen in Tab, Kopf und Ansage · test
- [ ] Die genannten fünf Dateien des Rahmens importieren `sessions/status`, `sessions/session-facts` und `terminal/shell-facts` nicht mehr.
  - Prüfung: standard · Erlaubnisliste aus Ticket 17 um 12 Zeilen kürzer · test
- [ ] Ansagen, Titel der Tabs und die Liste der Workspaces lauten wie vorher.
  - Prüfung: standard · Bestehende Tests der Ansagen grün · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, aus Ticket 13: Titel und Statuswort kommen aus `describe` im Renderer-Teil, nicht aus einem Ereignis der Komponente, damit auch nicht gezeichnete Inhalte sie haben. `RightSidebarEmpty.vue` fragt `candidates('right')` ([Importe ohne klare Stufe](../research/importe-ohne-stufe.md)).
