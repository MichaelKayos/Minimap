# 08: Sessions im Worktree erkennen und auf der Karte zeigen

**What to build:** Minimap ordnet Sessions, deren Startordner ein Worktree des Ordners ist, über `git worktree list` dem Ordner zu, egal wo er liegt, und zeigt auf der Session-Karte Name und Zustand des Worktrees.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Besitzer“ und „Anzeige und Verwaltung“.

## Abnahmekriterien

- [ ] Sessions in Worktrees außerhalb des Ordners (etwa `<Ordnername>.worktrees/x`) erscheinen im Ordner; Sessions in `.claude/worktrees/x` werden als Worktree erkannt statt als einfache Session.
- [ ] Der Besitzer (Ticket, Feature, keiner) ergibt sich aus dem Branch-Namen; was sich nicht ableiten lässt, steht lokal im Benutzerdatenordner je Ordner.
- [ ] Session-Karte: Name des Worktrees und Zustand als Wort: sauber, ungespeicherte Änderungen, n Commits voraus, zusammengeführt, fehlt.
- [ ] Der Zustand wird aktualisiert, ohne die Oberfläche zu blockieren; wie oft, steht im Kommentar dieses Tickets.
- [ ] Unit-Tests für Zuordnung, Besitzer aus dem Branch-Namen und Zustand.

## Comments
