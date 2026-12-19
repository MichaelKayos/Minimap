# 26: Gemergte Worktrees entfernen

**What to build:** Mit der lokalen Einstellung „Gemergte Worktrees entfernen“ (ab Werk aus) entfernt der Wächter nach dem Holen eigene, saubere Autopilot-Worktrees, deren Branch in den ausgecheckten gemergt ist.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q101; ADR 0016, 0029. Verwandt: 17.

## Abnahmekriterien

- [ ] Entfernt wird nur nach den Regeln von ADR 0016: `worktree remove` ohne `--force`, `branch -d`, Squash-Prüfung; nie ein Worktree mit lebender Session.
  - Prüfung: review · Integrationstest mit echtem Git inkl. Squash-Merge und geändertem Worktree · manual
- [ ] Aus ist die Vorgabe; jede Entfernung steht im Verlauf bzw. als Zeile der CLI.
  - Prüfung: standard · Unit-Test · manual
- [ ] Windows: eine Junction (etwa `node_modules`) wird vor dem Entfernen gelöst, ihr Ziel bleibt.
  - Prüfung: review · Integrationstest unter Windows mit Junction (Windows-Lauf der CI) · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** Squash-Merge und Junction einmal auf einem echten Rechner unter Windows bestätigen.

2026-12-19: Übergabe an den Autopilot.
