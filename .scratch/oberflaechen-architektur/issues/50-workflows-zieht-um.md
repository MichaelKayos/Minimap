# 50: Workflows: zieht um

**What to build:** Der Rahmen importiert nichts mehr aus dem Bereich Workflows.

**Type:** task

**Blocked by:** 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 27, 58, 62, 67, 121

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 88 Dateien im Bereich, 9 davon importieren den Store `view`; 2 Stores unter den Importen des Rahmens. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Workflows zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `workflows`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] Liste, Seite und Monitor der Workflows verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests der Workflows grün · test
- [ ] Jeder Workflow behält seinen eigenen Entwurf: Ein Wechsel des Tabs und das Öffnen eines anderen Workflows fragen nicht und verwerfen nichts (Entscheidung 121).
  - Prüfung: critical · Unit-Test mit zwei Tabs und zwei Workflows, beide mit Entwurf: hin und zurück, beide Entwürfe unverändert; Schließen fragt je Entwurf · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `workflows`, und `npm run probe:remove -- workflows` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Entscheidung 121: Kriterium zum Entwurf je Workflow ergänzt. Heute hält `stores/workflows.ts` nur einen Entwurf, und das Laden eines anderen Workflows verwirft ihn; mit dem Umzug fällt die Frage beim Wechsel des Tabs weg. Prüft ein bestehender Test diese Frage selbst, gilt für ihn Entscheidung 116.
