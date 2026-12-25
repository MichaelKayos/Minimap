# 78: Start und Steuerung der Workflow-Läufe nehmen Umgebung und Aufrufer, kein Fenster

**What to build:** Der Monitor reicht keine `WindowConnection` des Aufrufers mehr bis in `start`, `control`, `repeat`, `catchUp` und `testService`; ein Auftrag, der ein Fenster braucht, bekommt eines der Umgebung oder hält an.

**Type:** task

**Blocked by:** 77

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 107, 117, 143

**Anforderungen:** A1, A2, A4, A25

Erhebung: [Board und Workflows](../../architecture/research/einordnung/a-board-workflows.md), „Tiefe Bindung an ein Fenster“ (1), zweiter Teil. Den Haltegrund nennt das Ticket nach dem Stand von #333 (dort `window`); für Operationen nennt A1 `no-window`. Dass der Kern die PTY einer Terminal-Session selbst hält, ist ein eigenes Ticket in Schritt 5 (E117).

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] `start`, `control`, `repeat`, `catchUp` und `testService` des Monitors nehmen Umgebung und Aufrufer statt einer `WindowConnection`. Keine Funktion seiner Schnittstelle nimmt ein Fenster.
  - Prüfung: standard · Typtest: Die Schnittstelle von `createRunMonitor` nennt `WindowConnection` nicht · manual
- [ ] Ein Executor, dessen Auftrag ein Fenster braucht (ein Prompt in eine Terminal-Session), bekommt ein Fenster der Umgebung, wenn eines offen ist, gleich welcher Aufrufer den Lauf startete.
  - Prüfung: standard · Test: Start über einen Aufrufer ohne Fenster, ein Fenster der Umgebung ist offen, der Auftrag läuft · manual
- [ ] Ohne Fenster hält ein solcher Auftrag mit einem geschlossenen Grund an. Der Lauf wird nicht als gescheitert oder unklar gebucht, und nichts startet von selbst (A25).
  - Prüfung: critical · Test gegen das Laufjournal: Haltegrund ohne Fenster; mit Fenster lässt sich der Auftrag wiederholen · manual
- [ ] Schließt das Fenster, das einen Auftrag führt, mitten im Auftrag, endet der Auftrag wie heute als unklar und nie als erledigt.
  - Prüfung: critical · Test: Fenster schließt im Auftrag · manual
- [ ] Aufträge, die kein Fenster brauchen (Dienstschritte, externe Aufrufe, Git-Schritte), laufen ohne Fenster zu Ende.
  - Prüfung: standard · Test im Zusammenbau ohne Fenster je Art von Executor · manual
- [ ] Die Routen `workflowRuns.*` rufen den Monitor mit der Umgebung des Fensters und dem Aufrufer `owner`; im Fenster ändert sich nichts.
  - Prüfung: standard · Bestehende Tests der Läufe laufen; die betroffenen E2E-Journeys · manual

## Comments
