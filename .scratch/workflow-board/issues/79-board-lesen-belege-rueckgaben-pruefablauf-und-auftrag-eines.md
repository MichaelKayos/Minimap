# 79: Board lesen: Belege, Rückgaben, Prüfablauf und Auftrag eines Tickets

**What to build:** Ein Aufrufer liest zu einem Ticket Belege, Rückgaben, Prüfablauf, Prüfnotizen, Auftrag und den Stand der unabhängigen Prüfung ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, 71

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 146, 107

**Anforderungen:** A2, A4, A5

Einträge (10): `workflow.pointEvidence`, `workflow.pointAsset`, `workflow.extraChoices`, `workflow.returnHistory`, `workflow.recheckFiles`, `workflow.independentReview`, `workflow.runbook`, `workflow.reviewNotes`, `workflow.reviewDesign`, `workflow.assignment`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B2. Präfix der Operationen: `board.*` (E146).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] `workflow.pointAsset` antwortet mit den Bytes des Belegs und seinem Medientyp.
  - Prüfung: standard · Test: gleiche Bytes wie die Datei des Belegs · manual

## Comments
