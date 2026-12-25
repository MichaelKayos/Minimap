# 08: Schnitt des Ordners `git` entscheiden

**What to build:** Entscheiden, ob `src/main/git/` in eigene Funktionen für Worktrees, Git-Leiste und Prüfen geteilt wird, mit Zonen und Richtungen in `.fallowrc.main.jsonc`, und den Umbau in Tickets schneiden.

**Type:** grilling

**Status:** needs-triage

## Befund

- `src/main/git/` hat 50 Dateien und 6134 Zeilen in einer fallow-Zone (`.fallowrc.main.jsonc:55`); die Einstiegsdatei `src/main/git/index.ts:2-27` bedient drei Themen: Worktrees (`createWorktrees`, `createWorktreePreparation`), Git-Leiste (`readBranches`, `createGitActions`), Prüfen (`reviewHead`, `fileReviews`).
- `createWorktrees` gibt rund 36 Glieder zurück (`src/main/git/worktree-watch.ts:486-543`, dazu Teile aus `worktree-reads.ts` und `worktree-removal.ts`); der Typ ist `ReturnType<typeof createWorktrees>` (`:546`).
- `src/main/git/worktree-watch.ts` hat 392 Codezeilen, die Grenze ist 400 (`max-lines`).
- Welche der drei Themen einander nutzen dürfen, prüft heute kein Werkzeug.
- PR #49 (gemergt in `94b02eb4a`) hat die Kern-Erweiterung „Worktrees“ gebracht; sie meldet nur die Routen der Verwaltung an (`src/main/ipc/plugins/worktrees/index.ts`). `worktreeDetails` und die Worktrees selbst blieben Dienste des Kerns in `src/main/git/`, weil Sessions, Autopilot und die Ticket-Prüfung sie auch ohne die Erweiterung brauchen.

## Abnahmekriterien

- [ ] Entschieden: teilen oder nicht; wenn ja, welche Funktionen mit welchen Einstiegsdateien und Richtungen, und was mit der Kern-Erweiterung „Worktrees“ (`src/main/ipc/plugins/worktrees/`) geschieht.
  - Prüfung: critical · Entscheidung im Ticket, vom Menschen bestätigt · manual
- [ ] Bei „teilen“: Umbautickets in diesem Bereich, je Schritt eine Sitzung, frühestens nach integrationsreview/19 bis 27.
  - Prüfung: standard · Tickets angelegt, mit `**Blocked by:**` · manual
- [ ] Entschieden, ob eine Funktion ihre Schnittstelle als benannten Typ statt als `ReturnType<…>` führt.
  - Prüfung: standard · Entscheidung im Ticket · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Die Erweiterung „Worktrees“ hält nur Routen; der Kern behält die Worktrees, der Schnitt bleibt offen.
- 2026-12-23: Vom Nutzer entschieden: `src/main/git/` wird in drei Funktionen geteilt, Worktrees, Git-Leiste und Prüfen ([Zielarchitektur](../../../docs/architecture.md#zielarchitektur)). Offen bleiben Einstiegsdateien, Richtungen, die Kern-Erweiterung „Worktrees“, benannte Typen und die Umbautickets.
