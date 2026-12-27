# 17: Gemergter Worktree im Autopilot

**What to build:** „Session starten“ überspringt seit main gemergte Worktrees, der Autopilot nicht. Eine Regel für beide (Q48), ohne Q77/Q84 zu brechen: der Autopilot hält ein Ticket, dessen einziger Worktree gemergt ist, statt dort zu starten oder einen zweiten anzulegen.

**Type:** task

**Blocked by:** 16

**Status:** needs-info

Plan: [spec.md](../spec.md), Q48, Q77, Q84.

## Offene Entscheidung

Neuer Haltegrund „Worktree gemergt“ mit Wort im Katalog (Warteschlange zeigt ihn unter „Blockiert“, Start lehnt ab), oder bewusst zwei Regeln mit Vermerk an `preferredOf`.

## Abnahmekriterien

- [ ] Entschieden, wie ein gemergter Worktree im Autopilot zählt.
- [ ] Warteschlange und Start wählen gleich; nie ein zweiter Worktree für ein Ticket.
- [ ] Unit-Tests.

## Comments
