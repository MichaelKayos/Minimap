# 24: Prüfbremse

**What to build:** Der Wächter holt nichts Neues, solange eine einstellbare Zahl seiner Tickets in der Prüfspalte steht und ihr Branch noch nicht gemergt ist.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q96.

## Abnahmekriterien

- [ ] Lokale Einstellung „Prüfbremse“, ab Werk 5, 0 = ohne Grenze.
  - Prüfung: standard · Unit-Test der Einstellungen · manual
- [ ] Gezählt werden Tickets mit Autopilot-Worktree dieses Rechners in einer Prüfspalte, deren Branch nicht in den ausgecheckten Branch gemergt ist (Prüfung aus ADR 0016, auch Squash-Merge); bei erreichter Zahl kein Abholen und Zustand „wartet auf Prüfung (n)“.
  - Prüfung: standard · Unit-Tests der Zählung und des Wächters · manual

## Comments

2026-12-19: Übergabe an den Autopilot.
