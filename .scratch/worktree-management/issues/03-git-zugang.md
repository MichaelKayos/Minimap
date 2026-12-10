# 03: Zugang zu `git` als Port

**What to build:** Minimap kann `git` aus dem PATH starten, prüft die Mindestversion und meldet „Kein Git“, wenn es fehlt oder der Ordner kein Repo ist; nur die Befehle aus ADR 0016.

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [ADR 0016](../../../docs/adr/0016-git-nur-fuer-worktrees.md).

## Abnahmekriterien

- [ ] Port und Adapter für `git` nach ADR 0015; der Port bietet nur die Befehle aus ADR 0016 (anlegen, auflisten, Zustand, aufräumen, Basis bestimmen).
- [ ] Mindestversion festgelegt und geprüft; Ergebnis ist ein Grund aus einer geschlossenen Menge (vorhanden, fehlt, zu alt, kein Repo, keine Commits).
- [ ] Einstellungen wie `core.longpaths` gehen nur per `git -c …` an den Aufruf; keine Git-Konfiguration wird geschrieben.
- [ ] Die Auswertung der Ausgaben (`worktree list --porcelain`, `status --porcelain`, `rev-list --count`) liegt als reine Funktion in `src/shared`, mit Aufzeichnungen unter `fixtures/git/`.
- [ ] Ein Ersatzteil für Unit-Tests (`tests/fakes/git-cli.ts`) mit allen Befehlen des Ports.
- [ ] Die Branch-Anzeige bleibt ohne `git` wie bisher.

## Comments

**2026-12-10 (app-rahmen/48):** Der Anfang des Ports steht: `GitCli` in `src/main/ports/git-cli.ts` (heute nur `version` und `status`), Adapter `src/main/adapters/git-cli/git-cli.ts` über `HostPlatform.runGit` (PATH der Login-Shell, Worker unter Windows, Command Line Tools unter macOS), Mindestversion 2.17 in `src/shared/git/git-version.ts`, Auswertung von `status --porcelain=v2` in `src/shared/git/checkout-status.ts` mit `fixtures/git/`, Ersatzteil `tests/fakes/git-cli.ts`. Offen für dieses Ticket: die Befehle für Worktrees, die Gründe „kein Repo“ und „keine Commits“ und `git -c …`. ADR 0017 regelt den zweiten Zweck.

**2026-12-10 (Triage):** Alle Kriterien sind auf diesem Stand baubar; der Port wächst aus `GitCli` von app-rahmen/48 (nicht neu anlegen). Die Mindestversion 2.17 aus `src/shared/git/git-version.ts` gilt (`worktree add --lock`, `worktree remove`). Umsetzung in `feature/worktree-management-03-git-zugang`.

**2026-12-10 (Triage):** Das Ersatzteil für E2E ist nach 08 verschoben, den ersten Nutzer der Befehle; im E2E antwortet `tests/fakes/platform.ts` heute immer „missing“.
