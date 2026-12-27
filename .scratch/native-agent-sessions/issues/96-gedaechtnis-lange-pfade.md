# 96: Gedächtnis-Zeile bei sehr langen Projektpfaden

**What to build:** Die Zeile **Gedächtnis** im Reiter Umgebung sucht `MEMORY.md` von Claude Code unter `~/.claude/projects/<Pfad mit - statt Sonderzeichen>/memory/`. Claude Code kürzt sehr lange Pfade in diesem Ordnernamen; dann fehlt die Zeile, obwohl es ein Gedächtnis gibt. Die Zeile soll auch dann die richtige Datei finden, ohne zu raten.

**Type:** research

**Blocked by:** none

**Status:** needs-info

## Abnahmekriterien

- [ ] Belegt, wie Claude Code den Ordnernamen bildet, wenn der Pfad zu lang ist (Grenze, Kürzung, Anhängsel), mit Quelle.
  - Prüfung: research · Notiz unter `## Comments` mit Quelle
- [ ] Mit belegter Regel: `claudeProjectSlug` folgt ihr, mit Unit-Test für einen langen Pfad; ohne belegte Regel fehlt die Zeile weiterhin lieber, als eine falsche Datei zu öffnen.
  - Prüfung: standard · Unit-Test in `tests/unit/main/adapters/node-files/native-folder-facts.test.ts`

## Comments

2026-12-23: Restpunkt (P2) aus der Prüfung von native-agent-sessions/57, PR #165. Stelle: `claudeProjectSlug` in `src/main/adapters/node-files/native-folder-facts.ts`.
