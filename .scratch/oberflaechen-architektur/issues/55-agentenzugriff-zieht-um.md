# 55: Agentenzugriff: zieht um, mit MCP-Server

**What to build:** Der Rahmen importiert nichts mehr aus Agentenzugriff und MCP-Server.

**Type:** task

**Blocked by:** 31, 33, 39, 72

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 1, 9, 27, 29, 58, 62, 67

**Anforderungen:** A4, A6, A11, A17, A21

Größe: 18 Dateien im Bereich; 1 Store unter den Importen des Rahmens. Muster: Ticket 31 (Explorer) und das Rezept in `docs/howto/neue-kern-erweiterung.md`. Der Umzug läuft ohne Umstellung auf Basis-Komponenten (Entscheidung 62): Aussehen und Markup bleiben.

**Geteilte Dateien:** Erlaubnisliste (Ticket 17), Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Erlaubnisliste aus Ticket 17 hat keine Zeile mehr, die in den Bereich Agentenzugriff zeigt: Komponenten, reine Module, Stores und Composables erreicht der Rahmen nur noch über die Beiträge der Erweiterung `agent-access`.
  - Prüfung: standard · Diff der Erlaubnisliste zeigt nur Streichungen · test
- [ ] Die Dateien des Bereichs, die einen Rahmen-Store außer den vier Diensten (Entscheidung 97) und `plugin-slots` (bis Stufe 6, Entscheidung 118) importieren, nutzen die schmale API und sind von der Liste aus Ticket 18 gestrichen; eine Ansicht des Bereichs spricht keine andere direkt an.
  - Prüfung: standard · Diff der Liste zeigt die Streichungen · test
- [ ] Freigaben und Tokens verhalten sich wie vorher. `OperationStack.vue` → `agent-access/AccessRequests.vue` löst Ticket 72 (Stapel des Fensters).
  - Prüfung: critical · Bestehende Tests der Freigaben grün · test
- [ ] `scripts/quality/plugin-removal.json` führt die Dateien des Bereichs als eigene der Erweiterung `agent-access`, und `npm run probe:remove -- agent-access` besteht oder scheitert nur an Importen, die noch als Zeile auf der Erlaubnisliste aus Ticket 17 stehen.
  - Prüfung: standard · Ausgabe der Probe im Kommentar; jede gemeldete Datei steht auf der Erlaubnisliste · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, seit #351 gehören auch `stores/agent-steering`, `stores/agent-marks` und `use-steered-views` zum Bereich. `AccessStatus.vue` lässt `agent-steering` folgen; mit der Erweiterung kann er ihr Follower werden.
- 2026-12-25, Abgleich mit `main`: `use-steered-views.ts` geht mit `quiet` zurück und braucht die Antwort; dafür gibt es `FrameApi.back` (Entscheidung 128).
