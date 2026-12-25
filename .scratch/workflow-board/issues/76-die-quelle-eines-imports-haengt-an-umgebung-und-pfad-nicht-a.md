# 76: Die Quelle eines Imports hängt an Umgebung und Pfad, nicht an einem Token des Fensters

**What to build:** Die Schritte des Imports von Anforderungen nehmen den Pfad der Quelle, und die gelesene Quelle hält ein Dienst der Umgebung; heute hängt sie als Token am Fenster (`src/main/ipc/routes/workflow-import.ts`).

**Type:** task

**Blocked by:** agenten-zugriff/54

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 107

**Anforderungen:** A2, A4

Erhebung: [Board und Workflows](../../architecture/research/einordnung/a-board-workflows.md), „Tiefe Bindung an ein Fenster“ (2). Die Operationen dazu stehen in 84.

## Abnahmekriterien

- [ ] Ein Dienst der Umgebung öffnet eine Quelle nach ihrem Pfad. Übersicht, Vorschau und Import nehmen Umgebung und Pfad, keine Verbindung eines Fensters.
  - Prüfung: standard · Unit-Test des Dienstes; Test: kein Parameter vom Typ `Connection` · manual
- [ ] Hält der Dienst eine gelesene Quelle zwischen zwei Aufrufen im Planer, gibt er sie frei, sobald der Import fertig ist, derselbe Aufrufer eine andere Quelle öffnet oder die Umgebung endet. Danach hält der Planer nichts mehr.
  - Prüfung: critical · Test: Zahl der gehaltenen Quellen im Planer ist nach jedem der drei Fälle 0 · manual
- [ ] Vor dem Schreiben prüft der Import wie heute den vollen Pfad der Quelle; „ein Lauf je Umgebung“ (`busy`) gilt über alle Aufrufer.
  - Prüfung: critical · Test: zweiter Start während eines Laufs antwortet `busy`; Test mit einer Quelle, die sich zwischen Vorschau und Import ändert · manual
- [ ] Den Fortschritt eines Imports liefert der Dienst jedem, der ihn beobachtet, nicht nur dem Fenster, das ihn startete.
  - Prüfung: standard · Test: Beobachter ohne Fenster bekommt `done` und `total` · manual
- [ ] Die Routen `workflowImport.*` rufen den Dienst: `choose` öffnet den Dialog und reicht den Pfad weiter, und das Token des Fensters bildet nur noch die Route auf den Pfad ab. Der Dialog „Anforderungen importieren“ arbeitet unverändert.
  - Prüfung: standard · Bestehende Tests der Route und des Dialogs laufen · manual
- [ ] Der Dienst entsteht über den Auflöser aus agenten-zugriff/54 und läuft ohne Fenster.
  - Prüfung: standard · Test im Zusammenbau ohne Fenster · manual

## Comments
