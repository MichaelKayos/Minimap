# 88: Workflow-Läufe lesen: Läufe, Auslöser, Wirkungsplan und Belegbasis

**What to build:** Ein Aufrufer liest die Läufe einer Umgebung mit Prüfpunkten und Verbrauch, die Aktivierungen der Auslöser, den Wirkungsplan einer Fassung, die Belegbasis eines Laufs und womit ein Auftrag starten kann, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, 73, 77

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 143, 146, 107

**Anforderungen:** A2, A4, A5

Einträge (5): `workflowRuns.basis`, `workflowRuns.list`, `workflowRuns.agents`, `workflowRuns.preview`, `workflowRuns.triggers`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B9. Präfix der Operationen: `workflows.*` (E146). Abweichung von der Kette: Die vier Gruppen der Läufe hängen als eigener Zweig an 73, weil sie einen eigenen Vertrag und eigene Routen ändern (`workflow-runs.ts`) und auf #333 warten; in der Kette des Bereichs hielten sie sonst jede schreibende Gruppe des Boards auf. #333 ändert Ein- und Ausgaben dieser Einträge (`activate` mit `parallel`, `agents` mit `unattended`, neue `PAUSE_REASONS`); das zweite Kriterium führt die Tabelle nach.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `workflowRuns.list` und `workflowRuns.triggers` werden Ströme mit Momentaufnahme; sie ersetzen für andere Gesichter die Revision aus `workflowRuns.changed`, nach der das Fenster neu liest. Die Liste enthält die Prüfläufe im Hintergrund.
  - Prüfung: standard · Test: Der Start eines Laufs erscheint im Strom ohne erneutes Lesen · manual
- [ ] `workflowRuns.preview` nennt je aufgerufenem Workflow, ob seine Fassung auf diesem Gerät freigegeben ist (`granted`), und erteilt nichts.
  - Prüfung: standard · Test: Die Vorschau ändert das Register der Freigaben nicht · manual

## Comments

- 2026-12-25 (ABGLEICH-4): Pull Request #333 hat `workflow-runs.stack` gebracht (woran die Autopiloten dieses Rechners arbeiten und was wartet, über alle offenen Ordner, workflows/90) mit dem Ereignis `workflow-runs.stack-changed`. Kein Ticket und keine Zeile der Tabelle nennt den Eintrag. Er liest nur und gehört zu dieser Gruppe; das zweite Kriterium ordnet ihn vor dem Bau ein. Zu klären ist dabei: Die Antwort nennt alle offenen Ordner, das dritte Kriterium verlangt Daten nur dieses Ordners.
- 2026-12-25 (Entscheidung des Art-Directors): `workflow-runs.stack` geklärt. Für Agenten filtert die Operation auf den Ordner des Aufrufers, wie das dritte Kriterium es verlangt; das Fenster behält die ganze Sicht. Dazu ein Test: Ein Agent mit Freigabe für Ordner A sieht nichts aus Ordner B.
