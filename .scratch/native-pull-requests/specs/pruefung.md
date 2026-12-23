# Prüfstand · Pull Requests im Arbeitsstand

Die Prototypabnahme betrifft Ticket 01. Für die Produktumsetzung 02–18 gelten die Kriterien der einzelnen Tickets. Die [Bedienprüfung](../research/arbeitsstand/review.md) dokumentiert den frühen Entwurf. Die Änderungen an der Anwendung beginnen nach dem Merge von main auf dem Branch `codex/native-pull-requests`. Die Entscheidung zur Trennung von Freigabe und Merge steht in [ADR 0039](../../../docs/adr/0039-pr-freigabe-und-merge.md).

## Geprüfte Abläufe

- **Anlage und Wiederanlauf.** In einem temporären Repository zwei Arbeitskopien mit eigenem Draft anlegen. Schreibfehler nach der Worktree-Anlage auslösen. Bei Wiederholung dieselbe Arbeitskopie nutzen. Eine bestehende Quelle nur nach Zuordnung und Prüfung auf laufende Schreiber übernehmen.
- **Rangfolge.** In Electron im Beispielprojekt Nordlicht zwei lokale PRs am Griff tauschen. Nach dem Neustart stimmt der Rang. Eine gefilterte Auswahl verändert nur ihre eigenen Plätze. Die Favoriten verwenden eine getrennte Reihenfolge.
- **Navigation.** Liste bei 1280 und 1030 Pixeln, Detail und Review im laufenden Electron-Testfenster angesehen. Der Wechsel zum Review ließ die Stufe Design stehen. Im Beispiel ohne lokalen Branch war der Vergleich erwartungsgemäß nicht verfügbar.
- **Quellstand und Nachweise.** Reale temporäre Git-Repositories für Squash, Merge-Commit, fremde Übernahme, veraltete Spitzen und lokale Änderungen. Lokale Pflichtprüfungen lesen das Laufjournal. Die Prüfung kontrolliert Commit, Ticketversion und Workflow-Version.
- **Übergabe.** GitHub-Antworten, Kontoänderung, Offlinebetrieb, Seitenwechsel, Kommentare und Prüfergebnisse sind mit einem Ersatz für die Schnittstelle getestet. Die Komponententests verwenden simulierte Sessions und Autopilot-Läufe. In Nutzerprojekten wurden keine Agenten gestartet.

## Läufe und Grenzen

- Der lokale Lauf `npm run check:fast -- dafd60385` auf einem Zwischenstand meldete unter Windows bei der Oberflächentypprüfung `RangeError: Maximum call stack size exceeded`. Einzelne Tests zu Menüs und Erweiterungslisten waren durch die neue Navigation überholt. Die nachgeführten Erwartungen und zuvor unter Last abgebrochenen Tests wurden gezielt erneut geprüft.
- `npm run build:e2e` und die gezielten Electron-Journeys für die PR-Priorität, die Leistenanpassung und das Aufräumen eines gemergten Worktrees bestanden. Beim Windows-Neustart musste der Testtreiber die Test-App nach 15 Sekunden beenden. Die gespeicherten Ränge wurden anschließend von der neuen Instanz gelesen.
- `npm run quality:change -- --base dafd60385` meldete auf 9269a444e keine neuen blockierenden Befunde. Die CI bewertet zusätzlich die tatsächlich gemessene Abdeckung. Die erste Messung verlangte weitere Tests für zuvor nur statisch bewertete Funktionen.
- Den endgültigen Build und die vollständige CI zeigt [PR 112](https://github.com/MichaelKayos/Minimap/pull/112/checks). Ein grüner Linux-Draft ersetzt keine Prüfung unter macOS oder Windows mit echten Konten.

## Vor der Freigabe von Hand prüfen

1. Im eigenen Testprojekt eine Session anlegen. Im zweiten PR einen anderen Anbieter auswählen und zwischen beiden Entwürfen wechseln. Den Arbeitsstand pausieren und offene Aufträge ansehen.
2. Mit einem freigegebenen GitHub-Testrepository Push, Draft, Rückfragen und Review testen. Kontowechsel zwischen Vorschau und Bestätigung muss die Aktion abbrechen. Die Anmeldung der Git-Übertragung selbst verwaltet Git.
3. Bei gestapelten PRs nach einem Merge die neue Basis prüfen und gezielt ändern. Lokaler Zielwechsel ändert nur den Vergleich. Die entfernte Basis, Rebase und Aufräumen sind separate Entscheidungen.
4. Ein GitHub-PR ohne lokale Kopie kann schreibgeschützt geprüft werden. Veröffentlichung und lokale Kopplung sind auf dasselbe GitHub.com-Repository beschränkt. Der Abgleich wird bewusst ausgelöst. Die vier Vorbereitungsschritte des Autopiloten erzeugen bearbeitbare Aufträge. Parallelität und Startzeitfenster werden geprüft, Geld- und Tokenlimits nicht.
