---
title: "Minimap native Pull Requests"
description: "Pull Requests als Markdown im Projekt verfolgen, mit Worktrees verknüpfen und beim Anlegen eines Features direkt einen lokalen Draft eröffnen."
epic: "feature-backlog"
---

# Minimap native Pull Requests

## Ein Feature mit einem Draft beginnen

Im Dialog „Neues Feature“ lege ich „CSV-Export“ an und wähle „Neuen Worktree anlegen“ und „Draft-PR eröffnen“. Minimap schlägt den Featurenamen als Titel vor und zeigt mir Quellbranch und Basis. Nach dem Anlegen kann ich vom Feature aus den Worktree und den Entwurf öffnen. Im Entwurf beschreibe ich, was sich ändern soll, auch wenn der Branch noch keinen eigenen Commit hat.

Dafür brauche ich weder ein Remote noch ein GitHub-Konto. Die Auswahl ist freiwillig. Ich kann weiterhin nur ein Feature anlegen oder erst später einen PR verknüpfen. Ein Draft löst keinen Push aus.

## Was im Projekt bleibt

Jeder Pull Request ist ein eigenständiges Objekt mit einer eigenen Markdown-Datei im Projekt. Er beschreibt, welche Änderung aus einem Quellbranch in einen Zielbranch übernommen werden soll. Ich kann ihn unabhängig von einer Session öffnen, bearbeiten und seinen bisherigen Verlauf nachlesen.

Jeden [Worktree](../worktree-management/spec.md) kann ich mit einem neuen oder vorhandenen PR verknüpfen, auch wenn er außerhalb von Minimap angelegt wurde oder keinem Feature gehört. Die Verknüpfung ändert den Besitzer des Worktrees nicht. Entferne ich den Worktree, bleiben PR und Verlauf lesbar. Minimap zeigt an, dass der Worktree fehlt.

### Ablage und Identität (Q4, Q11–Q13)

Im Hauptordner liegt pro PR eine Datei unter `.minimap/pull-requests/<id>.md`. So bleibt sie beim Aufräumen des Worktrees erhalten. Jeder PR hat eine stabile UUID und eine fortlaufende Projektnummer, etwa „PR #42 · CSV-Export“. Eine GitHub-Nummer wird separat gespeichert. Die Dateien bleiben standardmäßig lokal. Minimap ändert die `.gitignore` nur mit Zustimmung. Eine gemeinsame Versionierung im Team folgt später.

Vorschlag für das Dateiformat: Das Frontmatter enthält ID, Nummer, Titel, Quell- und Zielbranch, aktuellen Status und Verknüpfungen. Im Text stehen Beschreibung, Diskussionen und ein datierter Verlauf der Statuswechsel.

## Beziehungen und Anlage (Q1–Q3, Q7–Q10)

- Ein PR gehört optional zu einem Feature und kann mehrere Tickets verknüpfen. Ein Feature kann mehrere PRs haben. Pro Quellbranch ist höchstens ein PR aktiv. Abgeschlossene PRs bleiben erhalten.
- Jeder andere lokale Branch kann Ziel sein. Wenn PR 2 auf den Quellbranch von PR 1 zielt, zeigt Minimap die Abhängigkeit an.
- Im Dialog „Neues Feature“ lassen sich Worktree, Draft und Session einzeln wählen. Ein Draft braucht einen Quellbranch. Die Session startet im gewählten Worktree. Minimap merkt sich persönliche Voreinstellungen.
- Jeder geeignete Worktree bietet „Pull Request erstellen“ oder „Pull Request öffnen“ an. Automatisches Anlegen ist konfigurierbar.
- Eine eigene PR-Ansicht zeigt Übersicht, Details, Änderungen, Commits, Reviews und Verlauf. Features, Tickets und Worktrees zeigen ihre verknüpften PRs.

## Lebenszyklus und Review (Q5, Q13–Q15)

| Status | Was er bedeutet |
| --- | --- |
| Entwurf | Die Änderung ist geplant oder in Arbeit. |
| Bereit zur Prüfung | Der Autor bittet um Review. Bei weiterer Arbeit kann er den PR wieder zum Entwurf machen. |
| In Prüfung | Das Review läuft. |
| Änderungen angefordert | Die Rückmeldung geht zur Überarbeitung zurück an den Autor. |
| Freigegeben | Ein Mensch hat den geprüften Stand freigegeben. |
| Zusammengeführt | Die Änderung wurde in den Zielbranch übernommen. |
| Geschlossen | Die Änderung wird ohne Merge beendet. |

Ein aktiver PR lässt sich jederzeit ohne Merge schließen. Allgemeine Kommentare und Zeilenkommentare unterstützen Antworten und erledigbare Diskussionen. Agenten können anhand einer Review-Vorlage prüfen, Befunde hinterlassen und eine Freigabe empfehlen. Die endgültige Freigabe gibt ein Mensch.

Neue Commits am Quellbranch entwerten die Freigabe. Frühere Reviews bleiben mit ihrem Prüfstand erhalten. Änderungen am Zielbranch lösen eine erneute Integrationsprüfung aus.

Beim CSV-Export kann ich nach dem Review zum Entwurf zurückkehren, das Trennzeichen korrigieren und erneut um Prüfung bitten. Beide Prüfanfragen bleiben im Verlauf sichtbar. Nach dem Merge kann ich nachvollziehen, wann und in welchen Branch der Export übernommen wurde.

Der PR-Status ist unabhängig vom Zustand des Worktrees und der [Abnahme einzelner Tickets](../verified-delivery/spec.md). Ein sauberer Worktree kann zu einem offenen Entwurf gehören. Die Abnahme des letzten Tickets führt keinen Merge aus und schließt den PR nicht.

## Zusammenführen (Q6, Q16–Q18)

Der Nutzer prüft die Vorschau und bestätigt den lokalen Merge ausdrücklich. Die erste Version bietet Squash als Vorgabe sowie Merge-Commit. Rebase folgt später. Diese Aktion erweitert die bisherige Merge-Regel und braucht eine eigene Architekturentscheidung. Der Autopilot merged nicht.

Die technische Sicherheit ist verbindlich. Minimap prüft insbesondere Konflikte und laufende Schreibvorgänge in betroffenen Worktrees. Das Projekt kann eine gültige Freigabe, erledigte blockierende Diskussionen und erfolgreiche Pflichtchecks verlangen.

Nach Erfolg markiert Minimap den PR als zusammengeführt. Der Nutzer kann den Worktree aufräumen, den Quellbranch löschen, verknüpfte Tickets zur Abnahme öffnen oder zum Feature zurückkehren. Diskussionen, Reviews und Verlauf bleiben erhalten.

## Navigation und Prüffluss (Q19–Q22)

„Pull Requests“ steht in der linken Navigation beim Feature Backlog. Die Zahl zählt PRs, die meine Aufmerksamkeit brauchen. Die Liste lässt sich nach Status, Feature, Autor, Reviewer und Zielbranch filtern. Abhängige PRs lassen sich als Baum aufklappen.

Die Detailseite im Hauptbereich hat die Reiter „Übersicht“, „Änderungen“, „Commits“ und „Checks“. Die Übersicht zeigt Beschreibung, Diskussion, Reviews und Verlauf. Rechts stehen Feature, Tickets, Worktree und Reviewer. Parallel kann eine Agenten-Session geöffnet sein.

Die [Prüfliste](../pruefliste/spec.md) führt Ticketabnahmen und PR-Reviews als getrennte Einträge. Wer ein Ticket abnimmt, beurteilt die fachliche Umsetzung. Wer den PR prüft, betrachtet die gesamte Änderung am Branch.

Im [geführten PR-Review](research/pr-fluss/pruefablauf.md) verbindet eine Übersicht aufklappbare Schritte mit jeweils einer aktuellen Entscheidung. Der Nutzer vergleicht die Änderung mit dem Auftrag, prüft die lokalen Checks und entscheidet über die Freigabe. Frühere und kommende Schritte lassen sich ansehen, ohne den Stand zu verlieren. Nach der Freigabe zeigt Minimap, dass der Zielbranch unverändert ist, und bietet den Merge getrennt an.

## Autopilot, Vorlagen und Checks (Q23–Q25)

Pro Projekt lässt sich für den [Autopiloten](../always-on-agents/spec.md) einstellen, ob er beim Arbeitsbeginn einen Draft anlegt, die Beschreibung aktualisiert, nach der Umsetzung ein Review anfordert und ein Agenten-Review startet. Freigabe und Merge bleiben beim Menschen.

PRs erhalten einen eigenen Einstieg für Session-Vorlagen. Vorgesehen sind „PR beschreiben“, „PR prüfen“, „Feedback bearbeiten“, „Konflikte lösen“ und „PR nachprüfen“ mit Platzhaltern wie `{{pr}}`, `{{branch}}`, `{{base}}` und `{{comments}}`.

Minimap-Workflows dienen als lokale Checks. Der Reiter „Checks“ zeigt je Prüfung den Status als Wort und den geprüften Commit. Ergebnisse von GitHub Actions können später hinzukommen.

## Lokaler Git-Ausschluss (Q26)

Beim Aktivieren bietet Minimap an, `/.minimap/pull-requests/` in die lokale Git-Ausschlussdatei einzutragen. Git liefert den Pfad über `git rev-parse --git-path info/exclude`. Der Eintrag gilt für alle verknüpften Worktrees dieses Klons. Die gemeinsame `.gitignore` bleibt unverändert. Ohne Zustimmung weist Minimap auf sichtbare Dateiänderungen hin.

## GitHub später zuschalten (Q27–Q28)

Der gesamte lokale Ablauf funktioniert offline. Wer später [GitHub](../github/spec.md) anbinden möchte, kann für einen bestehenden lokalen PR eine Synchronisierung einrichten. Die lokale ID und der bisherige Verlauf bleiben dabei erhalten. Der Verbindungsstatus wird getrennt vom PR-Status angezeigt.

Pro PR kann der Nutzer auf GitHub veröffentlichen, einen bestehenden GitHub-PR verknüpfen oder die Verbindung wieder trennen. Titel, Beschreibung, Draft- und PR-Status, Kommentare und Reviews lassen sich in beide Richtungen abgleichen. Veröffentlichungen erfordern eine ausdrückliche Bestätigung. Bei widersprüchlichen Änderungen entscheidet der Nutzer. GitHub Actions wird nur gelesen. Lokale Checks, Agenten-Sessions und interne Prüfnotizen bleiben lokal.

## Ausbaustufen (Q29)

Jede Stufe soll für sich nutzbar und testbar sein.

1. **Grundlage** – Markdown, Lebenszyklus, Worktrees und Feature-Erstellung
2. **Oberfläche** – Übersicht, Detailansicht, Diffs und Commits
3. **Review** – Kommentare, Freigaben, Agenten-Reviews und Prüfliste
4. **Integration** – lokale Checks, Merge, Aufräumen und gestapelte PRs
5. **Automatisierung** – Autopilot und Session-Vorlagen
6. **GitHub** – Veröffentlichung und Synchronisierung

## Sonderfälle (Q30–Q38)

- Geschlossene PRs können wieder geöffnet werden, wenn der Quellbranch existiert und keinen anderen aktiven PR hat. Zusammengeführte PRs bleiben abgeschlossen.
- Eindeutig belegte externe Merges übernimmt Minimap mit Herkunft in den Verlauf. Bei einem vermuteten Squash entscheidet der Nutzer.
- Fehlt ein Worktree oder Quellbranch, bleibt der PR lesbar. Minimap bietet Wiederherstellung oder erneute Verknüpfung an. Nach einem Zielwechsel werden Diff und Prüfgrundlage neu ermittelt. Frühere Freigaben gelten nicht mehr.
- Nach einem Merge bietet Minimap an, abhängige PRs auf das neue Ziel umzuhängen. Ein nötiger Rebase benötigt eine eigene Bestätigung. Solange die Abhängigkeit besteht, bleibt der bisherige Branch erhalten.
- Scheitert ein Schritt der Anlage, bleiben erfolgreiche Schritte erhalten. Der Nutzer kann Fehlendes erneut versuchen oder ohne PR fortfahren. Bis zur Entscheidung wartet der Sessionstart.
- Menschen und Agenten können das Markdown bearbeiten. Externe Änderungen werden validiert. Konflikte verhindern stilles Überschreiben. Fehlerhafte Dateien bleiben sichtbar und reparierbar.
- Der lesbare Verlauf enthält Ereignis-ID, Autor, Zeitpunkt und zugehörigen Commit, soweit vorhanden.
- Neue und bestehende Tickets erhalten wie Features einen PR-Einstieg. Auch die PR-Übersicht erlaubt das Anlegen ohne Feature.

## Umsetzung vorbereiten (Q39)

Die vier Konzept-Runden Q1–Q39 sind bestätigt. Die visuelle Abnahme steht aus.

- [Clickdummy](prototype/pr-fluss/clickdummy.html) und [Prüfaufgaben](issues/01-clickdummy.md)
- [Umsetzungsplan mit Ticketfolge](specs/umsetzung.md)
- [Entwurf für Architektur und Markdown](specs/vertrag.md)
