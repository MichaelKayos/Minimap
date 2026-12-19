# 25: Nacharbeit durch Vorspulen

**What to build:** Mit jedem Holen spult der Wächter seine sauberen Autopilot-Worktrees auf ihren Remote-Branch vor; steht das Ticket danach wieder in der Auslöserspalte, startet nach Q24 eine Session im selben Worktree.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q100, erweitert Q24.

## Abnahmekriterien

- [ ] Nur eigene Autopilot-Worktrees, nur sauber und nur vorspulen; Worktrees des Nutzers bleiben unberührt.
  - Prüfung: review · Integrationstest mit echtem Git: vorspulbar, geändert, auseinandergelaufen · manual
- [ ] Geändert oder auseinandergelaufen: Ticket *hängengeblieben* mit Grund als Wort, kein Start.
  - Prüfung: standard · Unit-Test der Warteschlange · manual
- [ ] Nach dem Vorspulen in der Auslöserspalte: Start im selben Worktree (Q24).
  - Prüfung: standard · Unit-Test des Wächters · manual

## Comments

2026-12-19: Übergabe an den Autopilot.
