# 83: Board und Workflows: Ticketdatei eines Worktrees zeigen, Assistent der Workflows fragen

**What to build:** Ein Aufrufer zeigt die Ticketdatei eines Worktrees in der Vorschau eines Fensters, liest ihren Pfad und fragt den Assistenten der Workflows nach Vorschlägen.

**Type:** task

**Blocked by:** agenten-zugriff/54, 82

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 116, 121, 122, 123, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (2): `workflow.showTicketCopy`, `workflowAssistant.ask`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B12. Präfix der Operationen: `board.*` und `workflows.*` (E146). Fensterprivat und in keiner Gruppe: `workflow.openTicketFile`, `workflow.openTicketImage` (E116), `workflow.pendingLinks`, `workflow.rememberLink`, `workflow.forgetLink` (E122). Der Lauf zum Modell des Assistenten geht mit Schritt 6 durch die Harness-Laufzeit (A6); hier bleibt sein heutiger Weg.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `workflow.showTicketCopy` wird eine Operation mit Wirkung `navigate` und Stufe `view` (E121); sie nimmt `slot` und antwortet ohne Fenster mit `no-window`.
  - Prüfung: standard · Test mit und ohne Fenster · manual
- [ ] Eine lesende Operation (Stufe `see`) nennt zu einem Ticket Worktree und Pfad der geltenden Fassung oder `main`. `workflow.openTicketFile` und `workflow.openTicketImage` bleiben beim Fenster (E116) und bestimmen ihren Pfad über denselben Handler.
  - Prüfung: standard · Test: gleicher Pfad wie der, den `openTicketFile` öffnet · manual
- [ ] `workflowAssistant.ask` wird eine Operation mit `control`, die keinen Dialog öffnet: Die Zustimmung vor dem Lauf zum Modell fragt die Route des Fensters, bevor sie den Handler ruft (E123). Der Lauf endet mit dem Abbruch seines Aufrufers, nicht mit einem Fenster.
  - Prüfung: critical · Test ohne Fenster: kein Dialog, Lauf mit einem Modell aus `tests/fakes/`; Test der Route: ohne „Erlauben“ kein Lauf · manual

## Comments
