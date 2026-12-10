# 08: Sessions im Worktree erkennen und auf der Karte zeigen

**What to build:** Minimap ordnet Sessions, deren Startordner ein Worktree des Ordners ist, über `git worktree list` dem Ordner zu, egal wo er liegt, und zeigt auf der Session-Karte den Namen des Worktrees, in der Kopfzeile auch seinen Zustand.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Besitzer“ und „Anzeige und Verwaltung“.

## Abnahmekriterien

- [ ] Sessions in Worktrees außerhalb des Ordners (etwa `<Ordnername>.worktrees/x`) erscheinen im Ordner; Sessions in `.claude/worktrees/x` werden als Worktree erkannt statt als einfache Session.
- [ ] Der Besitzer (Ticket, Feature, keiner) ergibt sich aus dem Branch-Namen; was sich nicht ableiten lässt, steht lokal im Benutzerdatenordner je Ordner.
- [ ] Session-Karte: nur der Name des Worktrees mit Zeichen, in der Zeile der Angaben direkt nach dem Status; ohne Worktree bleibt die Stelle leer. Die Fußzeile (Herkunft, Subagents, Ticket) bleibt unverändert (Q27).
- [ ] Kopfzeile der Session: Name, Zustand als Wort (sauber, ungespeicherte Änderungen, n Commits voraus, zusammengeführt, fehlt) und Branch.
- [ ] Der Zustand wird aktualisiert, ohne die Oberfläche zu blockieren; wie oft, steht im Kommentar dieses Tickets.
- [ ] Unit-Tests für Zuordnung, Besitzer aus dem Branch-Namen und Zustand.
- [ ] Im E2E antwortet das Ersatzteil für `git` mit aufgezeichneten Ausgaben, damit Worktrees dort sichtbar werden (aus 03 hierher verschoben: Im E2E läuft heute jeder `git`-Aufruf ins Leere, und vor 08 nutzt niemand die Befehle).

## Comments

**2026-12-10 (aus dem Review von 03):**

- `gitAvailability` sagt „missing“ auch, wenn der Hauptordner fehlt (Start mit fehlendem `cwd` scheitert wie ein fehlendes `git`): Ordner vorher prüfen.
- `rev-parse --verify HEAD` gibt auch in Unterordnern und in verknüpften Worktrees „present“: sicherstellen, dass `repo` der Hauptordner ist (etwa erster Eintrag von `worktree list`).
- „fehlt“ kommt aus der Prüfung des Ordners, nicht aus der Liste: Ein gesperrter Worktree ohne Ordner ist nicht `prunable`.
- `isMerged` ist auch bei einem Branch ohne Commits wahr; Squash-Merges erkennt es nicht.
- Die Typen `GitAvailability` und `WorktreeEntry` sind noch nicht exportiert (fallow); beim ersten Nutzer exportieren.
