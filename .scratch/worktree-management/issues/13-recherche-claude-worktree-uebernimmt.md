# 13: Recherche: Übernimmt `claude --worktree` einen Worktree von Minimap?

**What to build:** Prüfen, ob Claude Code einen Worktree, den Minimap unter `.claude/worktrees/<name>` angelegt hat, mit `claude --worktree <name>` übernimmt, ohne Basis oder Branch zu ändern, damit die Isolation von Claude Code dazukäme.

**Type:** research

**Status:** resolved

Plan: [spec.md](../spec.md), Q19; Hintergrund in der [Recherche](../research/best-practices-2026-12-09.md), Abschnitt 7 (Variante C′).

## Abnahmekriterien

- [x] Geprüft unter Windows mit der aktuellen Version von Claude Code, Ergebnis mit Version und Datum in einem Kommentar: Wird der vorhandene Worktree übernommen? Bleibt Branch und Basis, auch mit `worktree.baseRef` ab Werk? Was passiert beim Beenden (Rückfrage, Löschen von Worktree und Branch)? Gilt die Isolation dann wirklich?
- [x] Empfehlung: bei (B) aus der Spec bleiben oder umstellen; bei Umstellung ein Folge-Ticket.
- [x] Nicht geprüft: macOS und Linux, falls nicht verfügbar; das steht im Kommentar.

## Comments

**2026-12-10:** Geprüft unter Windows 11 mit Claude Code 2.1.340, Doku vom selben Tag ([Worktrees](https://code.claude.com/docs/en/worktrees), [Settings](https://code.claude.com/docs/en/settings)), Wegwerf-Repo mit einem echten `origin`. Nicht geprüft: macOS und Linux, die Rückfrage beim Beenden im interaktiven Modus (nur Doku), ein Worktree mit ungespeicherter Arbeit beim Ende von `-p`.

## Answer

- **Übernahme:** Ja. Ein mit `git worktree add --no-track --lock -b minimap/test1 -- .claude/worktrees/test1 feature/x` angelegter Worktree wird von `claude --worktree test1` geöffnet, ohne neuen Worktree oder Branch; Sperre, HEAD und Branch bleiben (laut Doku: „opens it instead of creating a new one“).
- **Branch und Basis:** Bleiben, auch mit `worktree.baseRef` `"fresh"` und `"head"` (geprüft gegen ein abweichendes `origin/main`). Zurückgesetzt würde laut Doku nur ein sauberer Worktree auf dem Branch `worktree-<name>`; `baseRef` nimmt keinen Branchnamen.
- **Beenden:** Laut Doku fragt Claude Code bei Arbeit im Worktree, ob er bleibt; „Entfernen“ löscht Ordner und Branch. Ob das auch für einen von Minimap angelegten Worktree gilt, ist offen; im `-p`-Modus gibt es keine Rückfrage, alles bleibt. Ein Risiko für Minimap: Eine Antwort im Terminal könnte Worktree und Branch löschen, die Minimap verwaltet.
- **Isolation:** Gilt wie bei eigenen Worktrees (Schreiben in den Hauptordner mit Write blockiert, ebenso `git -C`); Shell-Befehle schreiben weiter überallhin, es ist keine Sandbox.
- **Weitere Grenzen:** `--worktree` sucht nur unter `<repo>/.claude/worktrees/` (Q20 legt Worktrees standardmäßig außerhalb ab); interaktiv braucht es vorheriges Vertrauen in den Hauptordner.

**Empfehlung:** Bei (B) bleiben: Minimap legt den Worktree an und startet `claude` mit ihm als Startordner. (C′) funktioniert, kostet aber den Ort (gegen Q20) und birgt das Löschen über die Rückfrage beim Beenden. Kein Folge-Ticket für eine Umstellung; ein Start mit `--worktree` als Wahl für die Isolation wäre ein eigener, späterer Wunsch.
