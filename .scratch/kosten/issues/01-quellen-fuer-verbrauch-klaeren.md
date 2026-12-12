---
description: "Welche Quellen melden Tokens und Kosten einer Session, und woran lässt sich jede Antwort genau einmal zählen?"
---

# 01: Quellen für Verbrauch und Kosten klären

**What to build:** Klären, wo Claude Code Tokens und Kosten einer Session meldet, und wie sie sich ohne Doppelzählung lesen lassen. Daraus entstehen die Regeln für den Leser (02) und die Preistabelle (03).

**Type:** research

**Status:** needs-triage

## Abnahmekriterien

- [ ] Für das Transkript der Session, die Subagenten-Transkripte, `claude agents --json` und weitere Orte (etwa `~/.claude/`) ist festgehalten, welche Felder zu Verbrauch und Kosten sie haben. Belegt mit Ausschnitten aus Claude Code 2.1.x unter Windows. macOS und Linux sind vermerkt, wenn nicht geprüft.
- [ ] `costUSD`: Wo steht das Feld, in welchen Versionen, und ist es ein echter Betrag oder nur Text in einem Werkzeug-Ergebnis? Bei der Sichtung kam es in 141 Transkripten vor, ohne dass klar ist, wo.
- [ ] Der Schlüssel für die Doppelzählung ist geklärt: `message.id` je Antwort, auch über *Fortsetzen* (`--resume`, `--continue`) und kopierte Verläufe hinweg. Außerdem: Was bedeutet `usage.iterations`?
- [ ] Geklärt ist, ob der Verbrauch von Subagenten auch im Transkript der Session steht (dann würde er doppelt gezählt) oder nur in `subagents/`.
- [ ] Geklärt ist, wann Claude Code Transkripte löscht (`cleanupPeriodDays`) und wo Sessions aus Git-Worktrees liegen (vgl. `worktree-management/01`, früher `integrationen/06`).
- [ ] Die Antwort steht unter `## Answer` und in `research/verbrauch-quellen.md`. Die Tickets 02, 03 und 05 sind danach angepasst.

## Comments

- Ausgangspunkt ist die Recherche zur Anbindung an SDK und CLI in `.scratch/sessions/research/agent-sdk-integration.md` (Commit `704bf54`).
