# 84: Die übrigen Bereiche nutzen die schmale API

**What to build:** Auch die Bereiche ohne eigenes Umzugsticket importieren keinen Rahmen-Store mehr außer den vier Diensten.

**Type:** task

**Blocked by:** 25, 31, 33, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidungen 97, 117, 118, 121

**Anforderungen:** A16, A17, A21

**Umfang** (Importe ohne die vier Dienste, Stand `9778abb16`): `studio` 13, `interactions` 9, `agent-inbox` 8, `browser` 5, `host` 5, `studio-assistants` 4, `common` 3, `pull-requests` 2, je 1 `azure-devops` (seit #336), `canvas`, `extension-development`, `git-review`, `system-monitor` und `ohne-bereich`. Den Weg je Import nennt [die Tabelle](../research/wege-rahmen-stores.md). Zieht ein anderes Ticket einen dieser Bereiche vorher um, streicht es dessen Zeilen mit.

**Geteilte Dateien:** Zuordnung (Ticket 16) und Liste der Importeure (Ticket 18): nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die Listen der genannten Bereiche enthalten nur noch Zeilen zu `plugin-slots`; diese fallen mit den Tickets 62 und 79 bis 82.
  - Prüfung: standard · Diff der Listen zeigt nur Streichungen · test
- [ ] Whiteboard-Seite (`canvas`, `composables/use-whiteboard-sync.ts`) und Design-Studio (`studio`, `composables/use-studio-draft.ts`) behalten ihre Entwürfe selbst: Ein Wechsel des Tabs fragt nicht und verwirft nichts, Schließen fragt weiter. Erst dann fällt ihr `guardPage` weg (Entscheidung 121).
  - Prüfung: critical · Unit-Test je Seite mit ungespeichertem Entwurf: Tab wechseln und zurück, Entwurf unverändert und keine Frage; auch zwei Whiteboards in zwei Tabs; Schließen des Tabs und des Fensters fragt · test
- [ ] Für jede Datei aus `host`, `common` und `ohne-bereich` steht fest, ob sie zum Rahmen gehört oder die API nutzt; die Zuordnung aus Ticket 16 ist nachgeführt.
  - Prüfung: review · Begründung je Datei im Kommentar, vom Nutzer bestätigt · manual
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

Ausnahmen von der Testregel: Prüft ein bestehender Test den Weg über `editing.follow`, `addLeaveCheck` oder `registerLeaveGuard` selbst (`leave-guards.node.test.ts`, `studio-leave.test.ts`, `use-canvas-sync.node.test.ts`), trägt dieses Ticket die Zeile hier ein, und der Nutzer bestätigt sie, bevor sie sich ändert (Entscheidung 116).

## Comments

- 2026-12-25, angelegt aus der Nachprüfung zu G3 (Entscheidung 118).
- 2026-12-25, nach dem Merge von #336: Azure DevOps kam schon als Kern-Erweiterung, der Rahmen importiert nichts daraus. Ein eigenes Umzugsticket braucht der Bereich deshalb nicht; den einen Import eines Rahmen-Stores (`AzureBacklog.vue` → `view-tabs`, öffnet eine Ticketdatei in einem neuen Tab) löst dieses Ticket über `navigate`.
- 2026-12-25, Befund RAHMEN121-1 aus dem Review: Kriterium zu den Entwürfen ergänzt. Es folgt aus Entscheidung 121; neben den Workflows (Ticket 50) fragen heute nur diese zwei Seiten über `guardPage`.
- 2026-12-25, Abgleich mit `main` ([Bericht](../../../docs/review/abgleich-main-inhalte-app-rahmen-2026-12-25.md)), vor dem Bau zu klären: Der Umfang nennt für `canvas` einen Import, die Whiteboard-Bibliothek nutzt aber auch `view`, `drawer`, `sidebar`, `leave-guards` und `plugin-slots`. Neu zählen und die Bibliothek ausdrücklich nennen; `components/whiteboards/` hat noch keine Liste (Ticket 18).
