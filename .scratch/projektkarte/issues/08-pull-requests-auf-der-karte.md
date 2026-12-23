# 08: Pull Requests auf der Karte

**What to build:** Die Karte zeigt Pull Requests aus dem, was Minimap lokal weiß (Nummer aus der Session oder den Arbeitsständen, CI aus den Fakten der Arbeitsstände) mit „Stand hh:mm“, und Minimap merkt die Nummer als `prs:` im Frontmatter des Tickets, damit sie das Entfernen des Worktrees überdauert.

**Type:** task

**Plan:** Entscheidungen 8–10 der [Spec](../spec.md); ADR 0036; Quellen `pr-link` in `src/shared/claude-data/usage-metrics-parts.ts`, CI in `src/shared/work-contexts/ci-facts.ts`.

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein Pull Request erscheint rechts von seinem Worktree mit Nummer, Zustand als Wort (offen, CI rot, CI grün, gemergt) und „Stand hh:mm“; älter als die letzte Abfrage steht er leiser. Kein Abruf im Hintergrund.
  - Prüfung: review · Fixture mit alter und neuer CI · manual
- [ ] Minimap schreibt `prs:` nur mit `expect` und nie, solange eine Session an dem Ticket *läuft* oder *dich braucht*; nach dem Entfernen des Worktrees zeigt die Karte den Pull Request am Ticket.
  - Prüfung: review · Worktree entfernen, Karte zeigt den Pull Request weiter · manual
- [ ] `prs:` steht in `docs/agents/issue-tracker.md` unter „Fields the board manages“; ADR 0036 ist verlinkt.
  - Prüfung: standard · Text entspricht ADR 0036 · manual

## Comments

- 2026-12-20: Aus dem Grilling (Entscheidungen 8–10; [ADR 0036](../../../docs/adr/0036-ideen-und-pull-requests-in-markdown.md)). Ein Knopf „Von GitHub aktualisieren“ folgt später im Bereich `github`.
- 2026-12-20: Übergabe an den Autopilot.
