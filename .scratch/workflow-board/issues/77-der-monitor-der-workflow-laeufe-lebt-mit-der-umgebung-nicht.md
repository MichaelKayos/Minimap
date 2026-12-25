# 77: Der Monitor der Workflow-Läufe lebt mit der Umgebung, nicht mit einem Fenster

**What to build:** Der Monitor der Läufe einer Umgebung entsteht mit ihr und tickt, solange sie offen ist; heute entsteht er beim ersten Aufruf aus einem Fenster und tickt nur, solange ein Fenster die Umgebung zeigt (`src/main/ipc/routes/workflow-runs.ts`).

**Type:** task

**Blocked by:** agenten-zugriff/54

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 107, 143

**Anforderungen:** A1, A2, A4, A25

Erhebung: [Board und Workflows](../../architecture/research/einordnung/a-board-workflows.md), „Tiefe Bindung an ein Fenster“ (1). Dieses Ticket löst Entstehen, Takt und Ende; die `WindowConnection` in `start`, `control`, `repeat`, `catchUp` und `testService` löst 78. #333 ändert dieselben Dateien unter `src/main/workflows/` und bindet unbeaufsichtigte Schritte an ein Fenster; darum baut dieses Ticket erst auf dem Stand nach dem Merge.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Der Monitor entsteht über den Auflöser aus agenten-zugriff/54 beim Öffnen der Umgebung und endet mit ihr. In einer Umgebung ohne Fenster liest er das Laufjournal, stellt unterbrochene Läufe wieder her und liefert die Liste der Läufe.
  - Prüfung: critical · Test im Zusammenbau: Umgebung ohne Fenster öffnen, Läufe lesen, Umgebung schließen; kein Monitor und kein Zeitgeber bleibt · manual
- [ ] Der Takt von 5 Sekunden und das Wecken der Auslöser durch Ereignisse laufen, solange die Umgebung offen ist, auch ohne Fenster. Die Prüfung `owns` fragt, ob die Umgebung offen ist, nicht ob ein Fenster sie zeigt.
  - Prüfung: critical · Test mit gestellter Zeit: Ein Auslöser legt ohne Fenster einen Lauf an; nach dem Schließen der Umgebung tickt nichts · manual
- [ ] Schließt das letzte Fenster und der Kern hält die Umgebung weiter (`minimap serve`), läuft ein Lauf weiter. Endet die Umgebung, hält er an seinem letzten dauerhaften Prüfpunkt wie heute.
  - Prüfung: critical · Test beider Fälle gegen das Laufjournal · manual
- [ ] Die Prüfläufe im Hintergrund (`createBackgroundChecks`) beobachten das Board je Umgebung und starten ohne die Verbindung eines Fensters.
  - Prüfung: standard · Test: Prüflauf startet in einer Umgebung ohne Fenster · manual
- [ ] Die Revisionen der Teile `runs` und `triggers` führt der Monitor je Umgebung; jedes Fenster der Umgebung bekommt `workflowRuns.changed` wie heute.
  - Prüfung: standard · Bestehende Tests der Route laufen; Test: Die Revision steigt ohne Fenster · manual
- [ ] `reviewBusy` sperrt die Abnahme über den Monitor der Umgebung, ohne ein Fenster zu suchen.
  - Prüfung: standard · Test nach einem Neustart ohne Fenster · manual
- [ ] Im Fenster ändert sich nichts.
  - Prüfung: standard · Bestehende Tests der Läufe laufen; die betroffenen E2E-Journeys · manual

## Comments
