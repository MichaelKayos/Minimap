# 13: Recherche: Übernimmt `claude --worktree` einen Worktree von Minimap?

**What to build:** Prüfen, ob Claude Code einen Worktree, den Minimap unter `.claude/worktrees/<name>` angelegt hat, mit `claude --worktree <name>` übernimmt, ohne Basis oder Branch zu ändern, damit die Isolation von Claude Code dazukäme.

**Type:** research

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q19; Hintergrund in der [Recherche](../research/best-practices-2026-12-09.md), Abschnitt 7 (Variante C′).

## Abnahmekriterien

- [ ] Geprüft unter Windows mit der aktuellen Version von Claude Code, Ergebnis mit Version und Datum in einem Kommentar: Wird der vorhandene Worktree übernommen? Bleibt Branch und Basis, auch mit `worktree.baseRef` ab Werk? Was passiert beim Beenden (Rückfrage, Löschen von Worktree und Branch)? Gilt die Isolation dann wirklich?
- [ ] Empfehlung: bei (B) aus der Spec bleiben oder umstellen; bei Umstellung ein Folge-Ticket.
- [ ] Nicht geprüft: macOS und Linux, falls nicht verfügbar; das steht im Kommentar.

## Comments
