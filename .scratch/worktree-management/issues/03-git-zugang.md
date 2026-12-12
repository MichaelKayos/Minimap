---
stage: verify
---

# 03: Zugang zu `git` als Port

**What to build:** Minimap kann `git` aus dem PATH starten, prüft die Mindestversion und meldet „Kein Git“, wenn es fehlt oder der Ordner kein Repo ist; nur die Befehle aus ADR 0016.

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [ADR 0016](../../../docs/adr/0016-git-nur-fuer-worktrees.md).

## Abnahmekriterien

- [x] Port und Adapter für `git` nach ADR 0015; der Port bietet nur die Befehle aus ADR 0016 (anlegen, auflisten, Zustand, aufräumen, Basis bestimmen).
- [x] Mindestversion festgelegt und geprüft; Ergebnis ist ein Grund aus einer geschlossenen Menge (vorhanden, fehlt, zu alt, kein Repo, keine Commits).
- [x] Einstellungen wie `core.longpaths` gehen nur per `git -c …` an den Aufruf; keine Git-Konfiguration wird geschrieben.
- [x] Die Auswertung der Ausgaben (`worktree list --porcelain`, `status --porcelain`, `rev-list --count`) liegt als reine Funktion in `src/shared`, mit Aufzeichnungen unter `fixtures/git/`.
- [x] Ein Ersatzteil für Unit-Tests (`tests/fakes/git-cli.ts`) mit allen Befehlen des Ports.
- [x] Die Branch-Anzeige bleibt ohne `git` wie bisher.

## Comments

**2026-12-10 (app-rahmen/48):** Der Anfang des Ports steht: `GitCli` in `src/main/ports/git-cli.ts` (heute nur `version` und `status`), Adapter `src/main/adapters/git-cli/git-cli.ts` über `HostPlatform.runGit` (PATH der Login-Shell, Worker unter Windows, Command Line Tools unter macOS), Mindestversion 2.17 in `src/shared/git/git-version.ts`, Auswertung von `status --porcelain=v2` in `src/shared/git/checkout-status.ts` mit `fixtures/git/`, Ersatzteil `tests/fakes/git-cli.ts`. Offen für dieses Ticket: die Befehle für Worktrees, die Gründe „kein Repo“ und „keine Commits“ und `git -c …`. ADR 0017 regelt den zweiten Zweck.

**2026-12-10 (Triage):** Alle Kriterien sind auf diesem Stand baubar; der Port wächst aus `GitCli` von app-rahmen/48 (nicht neu anlegen). Die Mindestversion 2.17 aus `src/shared/git/git-version.ts` gilt (`worktree add --lock`, `worktree remove`). Umsetzung in `feature/worktree-management-03-git-zugang`.

**2026-12-10 (Triage):** Das Ersatzteil für E2E ist nach 08 verschoben, den ersten Nutzer der Befehle; im E2E antwortet `tests/fakes/platform.ts` heute immer „missing“.

**2026-12-10 (Umsetzung):** Branch `feature/worktree-management-03-git-zugang`, Commits `0d7015c8`..`e4b5a7c2`.

- Port `GitCli` mit `head`, `currentBranch`, `addWorktree` (`-c core.longpaths=true worktree add --no-track --lock -b <branch> -- <path> <base>`), `listWorktrees`, `countCommits`, `isMerged`, `unlockWorktree`, `removeWorktree` (ohne `--force`), `deleteBranch` (`-d`), `pruneWorktrees`; `version` und `status` unverändert. Alle Aufrufe im Hauptordner; Anlegen und Entfernen mit 300 s Zeitlimit.
- Branch- und Basisnamen prüft `isSafeRefName` (`src/shared/git/ref-name.ts`) vor dem Start; abgelehnt gibt `{ reason: 'refused' }`. Anlass: Im Review löschte ein Branchname `-D` über `worktree add` einen anderen Branch.
- Verfügbarkeit: `gitAvailability` in `src/shared/git/git-availability.ts` (present, missing, too-old, no-repo, no-commits) aus `git --version` und dem Exit-Code von `rev-parse --verify --quiet HEAD`. Auswertung in `src/shared/git/worktree-output.ts`, Aufzeichnungen in `fixtures/git/worktree.json` (git 2.48.1; von Hand gebaute Fälle sind so beschriftet).
- Offene Punkte aus dem Review stehen in 04, 08 und 11.

Ergebnisse auf `e4b5a7c2`:

- `npm run check`: grün, 522 Testdateien, 5942 Tests bestanden, 29 übersprungen.
- `npm run quality:change -- --base 24cc423a` (Start des Branches): „No issues in 13 changed files“. Ohne `--base` misst es gegen den alten Stand von `main` (rund 2000 Dateien) und meldet geerbte Funde, keinen in diesem Ticket.
- E2E mit Ersatzteilen: Im ersten Lauf scheiterte „Anordnung je Umgebung merken“ (app-rahmen/43; Seite beim Neustart geschlossen), der zweite volle Lauf bestand mit 146 von 146. Unsicherer Test, nicht von dieser Änderung.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
