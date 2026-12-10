# 02: Welche Tickets der Wächter holt

**What to build:** Eine reine Funktion bestimmt aus Board, Worktrees und Sessions, welche Tickets abholbar, beansprucht oder hängengeblieben sind und in welcher Reihenfolge der Wächter sie holt.

**Type:** task

**Blocked by:** worktree-management/12

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q2, Q3, Q9, Q12, Q13, Q24, Q35, Q37.

## Abnahmekriterien

- [ ] Abholbar ist ein Ticket vom Typ `task` oder `bug` in der Auslöserspalte, dessen `Blocked by` alle `resolved` sind, an dem keine Session lebt und das nicht `needs-triage` oder `needs-info` ist; `research`, `prototype`, `grilling` und `review` nie (Q2).
- [ ] Nur Tickets der eingestellten Features oder Epics; ohne Einschränkung alle Features des Ordners (Q3).
- [ ] Beansprucht ist ein Ticket mit Worktree (Branch `minimap/<feature>/<nn-slug>`), das nicht in der Auslöserspalte steht; steht es mit Worktree wieder in der Auslöserspalte ohne lebende Session, ist es abholbar für denselben Worktree (Q12, Q24).
- [ ] Hängengeblieben ist ein Ticket mit Worktree, ohne lebende Session, nicht in der Auslöserspalte, nicht in einer Prüfspalte und nicht geschlossen (Q13).
- [ ] Reihenfolge: Epic-Reihenfolge aus `workflow.json`, dann Feature alphabetisch, dann kleinste Ticketnummer (Q9).
- [ ] Die Spalte eines Tickets kommt aus der Fassung im Worktree, wenn es dort geändert ist (`worktree-management` Q10).
- [ ] Als Auslöserspalte gilt nur eine Spalte links der Zielspalte, die keiner von `needs-triage` und `needs-info` gehört; eine ungültige fällt auf „Bereit“ zurück (Q35).
- [ ] Ein Ticket, dessen Worktree aufgeräumt oder entfernt ist, ist wieder abholbar (Q37).
- [ ] Unit-Tests für jede Regel.

## Comments
