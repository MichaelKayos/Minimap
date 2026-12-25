# 91: Workflow-Läufe schreiben: einen Lauf steuern

**What to build:** Ein Aufrufer mit `control` steuert einen Lauf ohne Fenster: pausieren, fortsetzen, stoppen, abbrechen, neu starten, abzweigen, ausgleichen, eine Frage beantworten, einen Auftrag wiederholen, einen unklaren Auftrag abgleichen und einen Eingreifer überspringen.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, 90

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 116, 123, 143, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (1): `workflowRuns.control`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B10. Präfix der Operationen: `workflows.*` (E146).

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
- [ ] `workflowRuns.control` wird je Art eine Operation (E116): `pause`, `resume`, `stop`, `cancel`, `restart`, `fork`, `compensate`, `answer`, `retry`, `reconcile` und `intercept` mit `skip`. `intercept` mit `authorize` gibt es hier nicht; die Zustimmung erteilt 89.
  - Prüfung: standard · Test je Art über Fenster und CLI · manual
- [ ] Ein unzulässiger Übergang antwortet mit einem Grund der bestehenden Liste (etwa `invalidTransition`, `unsafeRestart`, `effectPending`, `held`); Lauf und Journal bleiben unverändert.
  - Prüfung: critical · Test je Grund gegen das Laufjournal · manual

## Comments
