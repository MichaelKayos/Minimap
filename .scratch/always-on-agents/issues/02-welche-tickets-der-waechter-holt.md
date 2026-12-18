---
stage: verify
---

# 02: Welche Tickets der Wächter holt

**What to build:** Eine reine Funktion bestimmt aus Board, Worktrees und Sessions, welche Tickets abholbar, beansprucht oder hängengeblieben sind und in welcher Reihenfolge der Wächter sie holt.

**Type:** task

**Blocked by:** worktree-management/12

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q2, Q3, Q9, Q12, Q13, Q24, Q35, Q37.

## Abnahmekriterien

- [x] Abholbar ist ein Ticket vom Typ `task` oder `bug` in der Auslöserspalte, dessen `Blocked by` alle `resolved` sind, an dem keine Session lebt und das nicht `needs-triage` oder `needs-info` ist; `research`, `prototype`, `grilling` und `review` nie (Q2).
- [x] Nur Tickets der eingestellten Features oder Epics; ohne Einschränkung alle Features des Ordners (Q3).
- [x] Beansprucht ist ein Ticket mit Worktree (Branch `minimap/<feature>/<nn-slug>`), das nicht in der Auslöserspalte steht; steht es mit Worktree wieder in der Auslöserspalte ohne lebende Session, ist es abholbar für denselben Worktree (Q12, Q24).
- [x] Hängengeblieben ist ein Ticket mit Worktree, ohne lebende Session, nicht in der Auslöserspalte, nicht in einer Prüfspalte und nicht geschlossen (Q13).
- [x] Reihenfolge: Epic-Reihenfolge aus `workflow.json`, dann Feature alphabetisch, dann kleinste Ticketnummer (Q9).
- [x] Die Spalte eines Tickets kommt aus der Fassung im Worktree, wenn es dort geändert ist (`worktree-management` Q10).
- [x] Als Auslöserspalte gilt nur eine Spalte links der Zielspalte, die keiner von `needs-triage` und `needs-info` gehört; eine ungültige fällt auf „Bereit“ zurück (Q35).
- [x] Ein Ticket, dessen Worktree aufgeräumt oder entfernt ist, ist wieder abholbar (Q37).
- [x] Unit-Tests für jede Regel.

## Comments

**2026-12-11:** gebaut in Welle 1 auf `feature/always-on-agents` (Commits `cf6d17c4`, `86d1abb7`, `331a3b8f`, `48ef1fc3`), Prüfung am Ende.

**2026-12-11, Prüfung am Ende (implement-feature):** auf `feature/always-on-agents` `npm run check` grün (668 Dateien, 8079 Tests, Coverage, Build, Budget, quality); `npm run quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 182 bestanden, die zwei roten Fälle (14 Anordnung, 15 Tastatur) zählten den neuen Knopf „Autopilot“ nicht mit, angepasst und einzeln grün. Reviews (Spec, Integration, Standards) ohne P0, alle P1 behoben; Verbesserungs- und Polierdurchgang gemacht. Von Hand prüfen: Autopilot in der echten App einschalten, ein Ticket aus Ready bis in die Prüfspalte laufen lassen, Vertrauensabfrage von Claude im neuen Worktree-Ordner beobachten.
