# 36: Rechte Leiste: der gewählte Inhalt aus dem Register

**What to build:** Die rechte Leiste zeigt ihren gewählten, gemerkten Inhalt über `ViewHost`; die vorübergehende Wahl (`rightContent`, heute „standard“ oder „git“) ist keine feste Menge mehr.

**Type:** task

**Blocked by:** 23, 26, 34

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 36, 41, 50, 58, 96, 102

**Anforderungen:** A3, A10, A21

**Geteilte Dateien:** `stores/drawer.ts`, `stores/right-sidebar.ts`, `components/frame/RightSidebarContent.vue`, `frame/sidebar-memory.ts`, `src/main/adapters/app-data/right-sidebar-store.ts`.

## Abnahmekriterien

- [ ] Der gemerkte Inhalt (`right-sidebar.json`) liest sich weiter und zeigt dasselbe wie vorher; geschrieben werden weiter die heutigen Namen.
  - Prüfung: critical · Unit-Test mit einem gespeicherten Stand von vor der Änderung · test
- [ ] Die Git-Leiste steht als Ansicht mit `remember: false` rechts und gibt nach dem Schließen den gemerkten Inhalt frei; `rightContent` wird wie heute nie gespeichert.
  - Prüfung: standard · Unit-Test · test
- [ ] `RightSidebarReading.vue` und `RightSidebarComposer.vue` liegen bei den Sessions; `RightSidebarContent.vue` importiert keinen Inhalt eines Bereichs.
  - Prüfung: standard · Importe von `RightSidebarContent.vue` in Komponenten von Bereichen: 0 · manual
- [ ] `pageAside` einer Seite steht als Ansicht rechts; bis Ticket 27 übersetzt das Register es je Seite.
  - Prüfung: standard · `plugin-page-aside.test.ts` unverändert grün · test
- [ ] Ein gewählter Inhalt, den niemand mehr anmeldet, bleibt gemerkt; die Leiste zeigt „nicht verfügbar“ und nach dem Einschalten wieder den Inhalt.
  - Prüfung: critical · Unit-Test vor und nach dem Anmelden · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidungen 95 und 116).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe außer den genannten · manual

Ausnahmen von der Testregel (Zeilen nach dem Stand `76be9f239`, beim Bau neu abgleichen):

- `rightBars` und `pageAside` bleiben als Schreibweise der Erweiterungen, bis Ticket 62 sie streicht; das Register übersetzt sie. Darum bleiben `tests/unit/renderer/src/plugins/git.node.test.ts` (26, 48), `slots.node.test.ts` (112, 115) und `design-studio.node.test.ts` (27) unverändert.
- `tests/unit/main/windows/right-sidebar-store.test.ts`, Zeile 56: Die Eingabe `kind: 'file'` gilt dort als fremd und fällt weg. Sie bleibt: `file` ist eine heutige Art ohne Platz in der rechten Leiste und wird weiter streng abgelehnt.

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, aus Ticket 13: Git-Leiste (`rightBars`) und Prüf-Chat (`workflow/ReviewChat.vue`) werden Ansichten in `right`, gezeigt mit `showRight(…, { remember: false })`; der gemerkte Inhalt bleibt darunter montiert. Startanzeige und vorab getippte Tasten verlassen `RightSidebarContent.vue` ([Importe ohne klare Stufe](../research/importe-ohne-stufe.md)).
- 2026-12-25, Person: Der Weg aus Ticket 13 ist angenommen (Entscheidung 90).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Vorrang rechts wie heute: Prüf-Chat, Git-Leiste, eigene Leiste der Seite, dann die gemerkte Wahl. Im Studio folgt die Leiste dem Browser-Tab, die gemerkte Wahl bleibt; Belegen von Hand beendet das Folgen bis zum nächsten Wechsel des Tabs; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test: `studio-sidebar.test.ts` und `plugin-page-aside.test.ts` unverändert grün, dazu ein Fall je Rang.
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Ob die Spalte beim Zeigen aufgeht, bleibt je Weg wie heute: Git öffnet sie, das Folgen im Studio nicht. Die Kurzfassung des Arbeitsstands (`WorkContextBrief.vue`) steht weiter über der leeren Leiste; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test je Fall.
