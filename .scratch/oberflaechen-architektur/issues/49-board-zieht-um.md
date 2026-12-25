# 49: Board: zieht um

**What to build:** Der Rahmen importiert nichts mehr aus dem Bereich Board (Ordner `workflow`).

**Type:** task

**Blocked by:** 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 27, 58, 62, 67

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 233 Dateien im Bereich, 3 davon importieren den Store `view`; 6 Stores unter den Importen des Rahmens. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Board zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `board`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] `EnvironmentRightSidebar.vue` lädt `workflow/ReviewChat.vue` nicht mehr direkt, oder der Import steht mit Grund in Ticket 66.
  - Prüfung: standard · Import entfällt oder Verweis auf Ticket 66 · manual
- [ ] Board, Backlog und Prüfliste verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests des Boards grün; E2E `--affected` · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `board`, und `npm run probe:remove -- board` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, nach dem Merge von #284 (Releases) wird dieses Ticket größer: Dazu kommen `components/workflow/releases/`, die Stores `releases`, `release-edits` und `release-planning` und neun Dialogarten in `stores/dialogs.ts`. Releases ist eine Ansicht der Seite `features` (Felder `releases` und `release` in `frame/pages.ts`), keine eigene Seite und kein eigener Bereich im Ribbon. Der Rahmen kennt den Store nicht: Der Bereich meldet über `view.answerReleases`, ob es eine Release-Datei noch gibt; mit dem Umzug übernimmt das `resolve` der Ansicht. Die Zahl der Dateien oben vor dem Bau neu zählen.
- 2026-12-25, Abgleich mit `main`: Seit #284 gehören die Releases zum Backlog. Offen: Umfang neu zählen (`WorkflowView.vue`, `BacklogViewSwitch.vue` und `ReleasesView.vue` importieren den Store `view`; `releasePlace` fehlt in der Tabelle der Wege). `workflow-navigation.ts` nutzt `onCommit` (Entscheidung 128). Ungespeicherte Eingaben an Releases gehen heute beim Schließen des Fensters verloren, siehe releases/26; ist das bis dahin gelöst, zieht der Wächter in `leave` um.
