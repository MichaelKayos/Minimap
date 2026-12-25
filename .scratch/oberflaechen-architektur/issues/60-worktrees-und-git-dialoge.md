# 60: Worktrees und Git: Dialoge und Stores

**What to build:** Die 5 Dialoge der Worktrees und der Store `git-bar` hängen an ihren bestehenden Kern-Erweiterungen; der Rahmen importiert sie nicht mehr.

**Type:** task

**Blocked by:** 31, 33, 39, 43

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 27, 57, 58, 62, 67

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 5 der 40 fachlichen Dialoge, Store `git-bar`. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Worktrees und Git zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `worktrees`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] Die 5 Dialoge kommen über den Behälter `dialogs` der Erweiterung `worktrees`; `git-bar` steht in der Zuordnung als Bereich Git und nicht mehr unter den Importen des Rahmens.
  - Prüfung: standard · Erlaubnisliste ohne diese Zeilen · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `worktrees`, und `npm run probe:remove -- worktrees` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, aus Ticket 13: Den Branch in `FolderSwitcher.vue` nennt Git über eine Fähigkeit `checkout-branch` (nur Kern, Entscheidung 88) statt über den Store `git-branch` ([Importe ohne klare Stufe](../research/importe-ohne-stufe.md)).
- 2026-12-25, Person: Der Weg aus Ticket 13 ist angenommen (Entscheidung 90).
