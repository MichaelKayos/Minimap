---
stage: verify
---

# 12: Das Board liest Tickets aus den Worktrees

**What to build:** Das Board zeigt für ein Ticket, das in einem aktiven Worktree geändert oder angelegt wurde, dessen Fassung mit dem Hinweis „im Worktree <Name>“, und Änderungen der App an diesem Ticket gehen in die Kopie im Worktree.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Tickets und Board“.

## Abnahmekriterien

- [x] Das Board beobachtet den Ticket-Ordner (`root`) jedes aktiven Worktrees neben dem des Hauptordners.
- [x] Unterscheidet sich ein Ticket im Worktree vom Hauptordner, zeigt das Board die Fassung aus dem Worktree mit „im Worktree <Name>“; neue Tickets im Worktree erscheinen ebenso.
- [x] Verschieben, Session verknüpfen und Abhaken an einem solchen Ticket schreibt in die Datei im Worktree.
- [x] Ist der Worktree zusammengeführt oder aufgeräumt, gilt wieder nur der Hauptordner.
- [x] Ist dasselbe Ticket in zwei Worktrees geändert, legt das Ticket fest, welcher gilt; die Entscheidung steht im Kommentar dieses Tickets.
- [x] Unit-Tests für die Auswahl der Fassung und das Ziel des Schreibens.

## Comments

**Entscheidung: welche Fassung gilt, auch bei zwei Worktrees** (2026-12-10, Umsetzung)

„Unterscheidet sich vom Hauptordner“ allein taugt nicht: Ein Worktree trägt eine ganze Kopie von `.scratch`, und nach jedem Schreiben im Hauptordner wiche jede alte Kopie ab; die Karte spränge auf den alten Stand zurück. Darum gilt:

- Ein aktiver Worktree spricht nur für die Tickets seines **Besitzers** (aus dem Branch-Namen, worktree-management/08) und für Tickets, die es im Hauptordner nicht gibt (dort angelegt). Ein Worktree eines Tickets spricht für dieses Ticket, einer eines Features für alle Tickets des Features, ein freier nur für neue Tickets.
- Für diese Tickets gilt seine Fassung, sobald es die Datei dort gibt, auch solange sie noch gleich ist: Anzeige („im Worktree <Name>“) und Schreiben meinen so immer dieselbe Datei.
- **Sprechen zwei Worktrees für dasselbe Ticket**, gilt der Besitzer Ticket vor Feature vor „neues Ticket“; bei Gleichstand der erste nach Name des Worktrees (dann Pfad), damit die Wahl nicht springt.
- Aktiv heißt: Git nennt ihn, der Ordner ist da, und er ist nicht „zusammengeführt“. Ohne bekannten Zustand (keine Session darin) zählt er; aufgeräumt nennt Git ihn nicht mehr.
- Wohin die App schreibt, bestimmt der Hauptprozess bei jedem Schreiben neu nach derselben Regel aus den Dateien, nie aus einem Pfad der Oberfläche; zeigte die Karte eine andere Fassung, passt ihr Kennzeichen nicht, und es kommt „inzwischen geändert“.

Fälle: `fixtures/workflow-worktrees/sources.json`; Regel in `src/shared/workflow/worktree-tickets.ts`.

**2026-12-10:** Gebaut in Welle 1 (Commits `47615bd3`..`83ff50b8`), Prüfung am Ende. Abweichung von Kriterium 2, zur Entscheidung durch den Nutzer: Ein Worktree zählt nur für die Tickets seines Besitzers und für neue Tickets, nicht für jede abweichende Datei (sonst verdrängen alte Kopien die aktuelle Fassung).

**2026-12-10, Nacharbeit: Der Worktree eines Features spricht nur für dort geänderte Tickets** (ersetzt den Punkt „einer eines Features für alle Tickets des Features“ oben)

Fall: Feature-Worktree F mit Kopien von #03 und #04 angelegt; der Ticket-Worktree T für #04 wird zusammengeführt und fällt heraus. Danach gewann die alte #04 aus F auf dem Board und als Ziel des Schreibens, und Verschieben aus dem Hauptordner schrieb in F und machte ihn „ungespeichert“. Darum gilt jetzt:

- Der Worktree eines **Tickets** spricht für dieses Ticket wie bisher, auch solange es noch gleich ist.
- Jeder Worktree spricht für Tickets, die es im Hauptordner nicht gibt (dort angelegt), wie bisher.
- Der Worktree eines **Features** spricht für ein Ticket seines Features nur, wenn sein Agent es dort geändert oder angelegt hat: Die Fassung weicht vom Hauptordner ab **und** die Datei ist dort geändert, nicht committet (`git status` im Worktree nennt sie, auch über einen ganz neuen Ordner `name/`) oder committet (siehe Nachtrag unten). Sonst gilt der Hauptordner, und die App schreibt dorthin.
- `git status` läuft schon je Worktree im Beobachter (`worktree-watch.ts`); seine Pfade gehen nur an das Board, nicht an die Seite. Scheitert `status`, gilt der letzte Stand.
- Dieselbe Regel gilt für Anzeige (`chooseCopies`), Ziel des Schreibens (`ticketCopy`), Einstellen und Wiederbeleben (`write-sunset.ts`). Eine neue Nummer beim Anlegen ist auch in keinem aktiven Worktree schon vergeben.

**2026-12-10, Nachtrag: committete Änderungen, Bilder und „Datei öffnen“** (ersetzt die Grenze und das Offene der Nacharbeit)

- **Committet im Feature-Worktree:** Der Beobachter fragt beim Worktree eines Features `git --literal-pathspecs diff --name-only -z --no-renames <basis>...<branch> -- <root>/<feature>/issues/` im Hauptordner (Basis: die gemerkte, sonst der Branch des Hauptordners). Drei Punkte: was der Branch seit der Abzweigung committet hat, nicht der Unterschied zum heutigen Stand der Basis. Steht das Ticket darin und weicht seine Fassung vom Hauptordner ab, gilt sie bis zum Merge, auch wenn `git status` leer ist. Nach einem Rebase auf eine neuere Basis gleicht die Kopie dem Hauptordner, und der Hauptordner gilt. Git läuft nur, wenn sich der Commit des Worktrees (oder Basis, Ordner) bewegt hat, wie `rev-list --count`; scheitert es, gilt der letzte Stand. Neuer Befehl für denselben Zweck, mit Grund in ADR 0016 unter „Umsetzung“; `<root>` aus „Workflow konfigurieren“.
- **Bilder im Text:** Der Hauptprozess löst sie gegen den Ordner der geltenden Fassung auf (`copyOfTicket`, dieselbe Regel wie das Schreiben), nie gegen einen Pfad der Seite; dass das Bild in diesem Ordner liegt, prüft der Datei-Port wie bisher. Wechselt die Fassung, laden die Bilder neu.
- **„Datei öffnen“** (und „Datei ansehen“ nach einer Änderung von außen): Gilt die Fassung aus einem Worktree, öffnet der Hauptprozess deren Datei mit dem Programm des Systems (`workflow.openTicketFile`); die Vorschau der App kennt nur Dateien der Umgebung. Gilt der Hauptordner, zeigt die Vorschau sie wie bisher.
- **Klick auf ein Bild:** Gilt die Fassung aus einem Worktree, öffnet der Hauptprozess das Bild aus deren Ordner mit dem Programm des Systems (`workflow.openTicketImage`), wie „Datei öffnen“. Den Ordner bestimmt er nach derselben Regel (`copyOfTicket`), aus Ticket und `src` wie beim Laden, nie aus einem Pfad der Seite; geöffnet wird nur, was er dort als Bild liest (drinnen, erlaubte Endung, passender Inhalt), sein aufgelöstes Ziel. Sonst, oder öffnet das System es nicht, sagt es ein Hinweis. Gilt der Hauptordner, zeigt die Vorschau es wie bisher.
- Grenze: Wird der Branch eines Feature-Worktrees per Squash oder Rebase in die Basis gebracht, gilt Git ihn nicht als zusammengeführt; der Worktree bleibt aktiv, und seine Tickets bleiben im Vergleich `<basis>...<branch>`. Solange ihre Fassung dem Hauptordner gleicht, gilt der Hauptordner; schreibt die App danach im Hauptordner, gewinnt die alte Kopie wieder. Abhilfe: den Worktree aufräumen.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.
Grenze siehe Kommentare oben (Squash-Merge). Nachtrag: Ein Klick auf ein Bild einer Worktree-Fassung öffnet es jetzt aus dem Worktree (siehe Nachtrag oben).

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
