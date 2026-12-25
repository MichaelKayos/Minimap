# 90: Workflow-Läufe schreiben: starten, wiederholen, Probelauf und Auslöser

**What to build:** Ein Aufrufer mit `control` startet einen Lauf eines veröffentlichten Workflows, wiederholt einen Prüflauf, führt einen Dienstschritt zur Probe aus, pausiert eine Aktivierung und entscheidet über verpasste Auslöser, ohne Fenster und ohne dabei Rechte zu erteilen.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, 89

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 116, 117, 123, 143, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (5): `workflowRuns.start`, `workflowRuns.repeat`, `workflowRuns.testService`, `workflowRuns.deactivate`, `workflowRuns.catchUp`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B10. Präfix der Operationen: `workflows.*` (E146). Abweichung von der Erhebung: `workflowRuns.testService` steht dort als „nur Mensch“, weil es mit `keys` erteilt; nach E123 ist das Erteilen abgetrennt, und das Ausführen geht mit `control`. `workflowRuns.deactivate` mindert nur und entzieht keine Rechte. B10 ist geteilt: Das Steuern steht in 91.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] Ohne erteilte Rechte (89) antworten `workflowRuns.start` und `workflowRuns.testService` mit dem festen Grund `denied`, wie `repeat` heute; keine Operation der Gruppe erteilt etwas.
  - Prüfung: critical · Test: Ein Start ohne Freigabe ändert Register und Laufjournal nicht · manual
- [ ] `workflowRuns.testService` behält `confirmed: true` als Pflichtfeld, weil der Schritt nach außen wirkt; `control` genügt (E116, E123).
  - Prüfung: critical · Test ohne `confirmed`: Das Schema weist ab, kein Aufruf nach außen · manual
- [ ] Ein Auftrag, der ein Fenster braucht, hält ohne Fenster mit dem Grund aus 78; der Start selbst gelingt.
  - Prüfung: standard · Test: Lauf mit einem Schritt in einer Terminal-Session, ohne Fenster gestartet · manual

## Comments
