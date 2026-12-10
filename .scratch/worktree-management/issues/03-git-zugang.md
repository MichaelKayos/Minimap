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
- [ ] Ein Ersatzteil für Tests und E2E.
- [ ] Die Branch-Anzeige bleibt ohne `git` wie bisher.

## Comments
