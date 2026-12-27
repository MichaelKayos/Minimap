# Pull Requests im Arbeitsstand umsetzen

Der erste nutzbare Ablauf umfasst 01 bis 07. In einem Projekt mit zwei Arbeitsständen lege ich zwei parallele lokale PRs an, finde sie projektweit und öffne aus jedem Detail den richtigen Arbeitsstand. 01 bis 07 umfassen Startseite, Favoriten und die Übersicht mit lokalen Records. 17 und 18 ergänzen den vollständigen GitHub-Bestand, die Verknüpfung und den Abgleich.

| Ticket | Wartet auf |
| --- | --- |
| [01 · Vom Arbeitsstand zum PR und zurück](../issues/01-clickdummy.md) | – |
| [02 · Arbeitsstand mit Board-Umfang und PRs verbinden](../issues/02-modell.md) | – |
| [03 · PR-Records über Worktrees hinweg lesen](../issues/03-ablage.md) | 02 |
| [04 · Haupt-Worktree und parallele PRs verwalten](../issues/04-worktree.md) | 03 |
| [05 · PR aus einem Arbeitsstand erstellen](../issues/05-anlage.md) | 01, 04 |
| [06 · PR-Übersicht im Projekt und im Arbeitsstand](../issues/06-liste.md) | 01, 04 |
| [07 · PR-Detailseite mit Kontext und Vergleich](../issues/07-details.md) | 06 |
| [08 · Geführter Review und Freigabe](../issues/08-review.md) | 07 |
| [09 · Ticketabnahme und PR-Prüfung](../issues/09-pruefliste.md) | 08 |
| [10 · Agenten-Review](../issues/10-agent.md) | 08 |
| [11 · Pflichtchecks](../issues/11-checks.md) | 08 |
| [12 · Abhängigkeiten](../issues/12-stapel.md) | 07 |
| [13 · Lokaler Merge](../issues/13-merge.md) | 11, 12 |
| [14 · Abschluss und Aufräumen](../issues/14-abschluss.md) | 13 |
| [15 · Session-Vorlagen](../issues/15-vorlagen.md) | 10 |
| [16 · Autopilot](../issues/16-autopilot.md) | 05, 15 |
| [17 · GitHub-Verknüpfung](../issues/17-github.md) | 07 |
| [18 · Abgleich mit GitHub](../issues/18-sync.md) | 08, 11, 17 |

## Prüfumfang des Entwurfs

Der [Durchlauf](ablauf.md) verbindet die zehn Interviewrunden. [Q1–Q110](entscheidungen.md) sind Produktentscheidungen. Die Verweise in den Tickets zeigen den fachlichen Zusammenhang. Vor automatisierter Umsetzung müssen große Aufgaben weiter zerlegt und konkrete Prüfbefehle ergänzt werden.

Der [Clickdummy](../prototype/arbeitsstand/README.md) zeigt die Kernwege mit Beispieldaten. Die folgenden Prüffälle betreffen die spätere Produktumsetzung.

## Prüfung über die Ticketgrenzen hinweg

1. „Rechnungen exportieren“ bei verbundenem GitHub über die erste Nachricht anlegen. Aus der Session zurück zur Startseite wechseln. Ein Haupt-Worktree und genau ein unveröffentlichter Draft entstehen. Vom Composer über Historie und PRs zu Änderungen gehen. Im Arbeitsstand „Rechnungen exportieren“ ein Epic, eines seiner Features und ein zugehöriges Ticket auswählen. Die Anzahl enthält das Ticket einmal. Für „CSV-Format“ nur dieses Ticket übernehmen.
2. „Exportvorschau“ in einer zusätzlichen Arbeitskopie anlegen. Den ersten PR blockieren. Im zweiten PR bleiben Stufe und Bearbeitung unverändert.
3. Den lokalen Draft und einen reinen GitHub-PR favorisieren. Nach Veröffentlichung und Neustart stehen beide genau einmal im Sidepanel. Über die Projektübersicht einen fremden PR ohne Zuordnung öffnen. Nach bewusster Zuordnung zum zweiten Arbeitsstand „Anmeldung vereinfachen“ bleibt seine lokale ID erhalten.
4. Den CSV-PR nach Aufhebung des Blockers prüfen und mergen. Die Vorschau bleibt offen. Weder das Ticket noch der Arbeitsstand schließt sich. Keine Arbeitskopie wird automatisch entfernt.
