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
