---
stage: build
---

# 12: Das Board liest Tickets aus den Worktrees

**What to build:** Das Board zeigt für ein Ticket, das in einem aktiven Worktree geändert oder angelegt wurde, dessen Fassung mit dem Hinweis „im Worktree <Name>“, und Änderungen der App an diesem Ticket gehen in die Kopie im Worktree.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Tickets und Board“.

## Abnahmekriterien

- [ ] Das Board beobachtet den Ticket-Ordner (`root`) jedes aktiven Worktrees neben dem des Hauptordners.
- [ ] Unterscheidet sich ein Ticket im Worktree vom Hauptordner, zeigt das Board die Fassung aus dem Worktree mit „im Worktree <Name>“; neue Tickets im Worktree erscheinen ebenso.
- [ ] Verschieben, Session verknüpfen und Abhaken an einem solchen Ticket schreibt in die Datei im Worktree.
- [ ] Ist der Worktree zusammengeführt oder aufgeräumt, gilt wieder nur der Hauptordner.
- [ ] Ist dasselbe Ticket in zwei Worktrees geändert, legt das Ticket fest, welcher gilt; die Entscheidung steht im Kommentar dieses Tickets.
- [ ] Unit-Tests für die Auswahl der Fassung und das Ziel des Schreibens.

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
- Der Worktree eines **Features** spricht für ein Ticket seines Features nur, wenn sein Agent es dort geändert oder angelegt hat: Die Fassung weicht vom Hauptordner ab **und** `git status` in diesem Worktree nennt die Datei als geändert oder neu (auch über einen ganz neuen Ordner `name/`). Sonst gilt der Hauptordner, und die App schreibt dorthin.
- `git status` läuft schon je Worktree im Beobachter (`worktree-watch.ts`); seine Pfade gehen nur an das Board, nicht an die Seite. Scheitert `status`, gilt der letzte Stand. Kein neuer Git-Befehl.
- Dieselbe Regel gilt für Anzeige (`chooseCopies`), Ziel des Schreibens (`ticketCopy`), Einstellen und Wiederbeleben (`write-sunset.ts`). Eine neue Nummer beim Anlegen ist auch in keinem aktiven Worktree schon vergeben.

Grenze: Committet der Agent die Änderung im Feature-Worktree, nennt `git status` sie nicht mehr, und bis zum Merge gilt wieder die Fassung im Hauptordner. Das zu sehen bräuchte einen neuen Git-Befehl (Vergleich mit der Basis), also ein ADR. Offen: Bilder eines Tickets und „Datei öffnen“ meinen weiter die Datei im Hauptordner, auch wenn die Karte die Fassung aus einem Worktree zeigt.
