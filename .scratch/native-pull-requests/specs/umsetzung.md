# Umsetzung nativer Pull Requests

Die Phasen beschreiben die Lieferfolge. Die Blocker in den Tickets nennen die direkten fachlichen Abhängigkeiten. Die erste Stufe liefert bereits einen lokalen Draft mit einfacher Bearbeitung. Die vollständige Übersicht folgt in Stufe 2.

| Stufe | Ticket | Wartet auf |
| --- | --- | --- |
| Vorab | [01 · PR-Abläufe im Clickdummy abnehmen](../issues/01-clickdummy.md) | – |
| 1 · Grundlage | [02 · PR-Dateien und Zustandswechsel modellieren](../issues/02-modell.md) | – |
| 1 · Grundlage | [03 · PRs im Hauptordner sicher verwalten](../issues/03-ablage.md) | 02 |
| 1 · Grundlage | [04 · PRs an Branch und Worktree finden](../issues/04-worktree.md) | 03 |
| 1 · Grundlage | [05 · Feature oder Ticket mit Draft anlegen](../issues/05-anlage.md) | 01, 04 |
| 2 · Oberfläche | [06 · PR-Übersicht und Navigation bauen](../issues/06-liste.md) | 01, 04 |
| 2 · Oberfläche | [07 · PR-Details und Branchvergleich anzeigen](../issues/07-details.md) | 06 |
| 3 · Review | [08 · Diskussion und Freigabe an den Prüfstand binden](../issues/08-review.md) | 07 |
| 3 · Review | [09 · Ticketabnahmen und PR-Reviews getrennt anbieten](../issues/09-pruefliste.md) | 08 |
| 3 · Review | [10 · Review an eine Agenten-Session übergeben](../issues/10-agent.md) | 08 |
| 4 · Integration | [11 · Lokale Workflows als Pflichtchecks auswerten](../issues/11-checks.md) | 08 |
| 4 · Integration | [12 · Abhängigkeiten zwischen PRs auflösen](../issues/12-stapel.md) | 07 |
| 4 · Integration | [13 · Bestätigten Merge lokal ausführen](../issues/13-merge.md) | 11, 12 |
| 4 · Integration | [14 · Externe Merges erkennen und sicher aufräumen](../issues/14-abschluss.md) | 13 |
| 5 · Automatisierung | [15 · PR-Vorlagen für Sessions ergänzen](../issues/15-vorlagen.md) | 10 |
| 5 · Automatisierung | [16 · PR-Schritte im Autopiloten konfigurieren](../issues/16-autopilot.md) | 05, 15 |
| 6 · GitHub | [17 · Lokalen PR mit GitHub verbinden](../issues/17-github.md) | 07 |
| 6 · GitHub | [18 · GitHub-Änderungen kontrolliert abgleichen](../issues/18-sync.md) | 08, 11, 17 |

## Vor der Umsetzung

Die Tickets sind zur Triage angelegt. Ticket 01 prüft die Bedienung. Ticket 02 kann unabhängig davon fachlich vorbereitet werden. Die [Architekturvorschläge](vertrag.md) sind vor der jeweiligen Implementierung mit dem aktuellen Stand abzugleichen. Die Prüfliste ist selbst in Planung. Vor Ticket 09 mit dem Bereich Prüfliste den verfügbaren Einstieg klären.

## Gemeinsame Abnahme

- Sichtbare Zustände als Wort und Bedienung per Tastatur. Texte aus dem deutschen und englischen Katalog. UI-Änderungen in der isolierten Dev-App prüfen.
- Reine Regeln mit Unit-Tests, Dateikonflikte mit Port-Fakes und Git-Aktionen mit temporären Repositories prüfen. Externe Dienste simulieren.
- Durchgängiger Test ab Stufe 4 vom Feature ohne Remote über Draft, Review und geänderten Commit bis zur erneuten Freigabe und zum Merge. Im Fehlerfall bleibt die Arbeit erhalten.
- Vor der Prüfspalte gelten die [Projektregeln](../../../docs/agents/issue-tracker.md) einschließlich `npm run check` und `npm run quality:change`.
