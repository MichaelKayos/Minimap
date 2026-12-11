# 22: Wege zum Worktree: Rückweg, Link im Session-Kopf, Terminal im Worktree

**What to build:** Der Nutzer kommt von einer Session zu ihrem Worktree und aus der Worktree-Ansicht zurück; „Im Terminal öffnen“ und „Neues Terminal“ öffnen eine Shell im Worktree.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Priorität P2, aus dem UX-Review vom 11. Dezember 2026 (Befunde 11, 12, 20).

## Was passiert

- `OFFERS.shell = false`, `openShell` tut nichts (`src/renderer/src/stores/worktrees.ts`); der Grund verweist auf das erledigte, fremde `terminal/29`. Shells im Fenster gibt es inzwischen (`stores/shells.ts`, `openNew(startIn)`).
- „Neues Terminal“ an der Karte „Neue Session“ in der Worktree-Ansicht ruft `shells.openNew()` ohne Ordner: Die Shell startet im Hauptordner (`NewSessionCard.vue`).
- Der Worktree im Kopf einer Session (`SessionWorktree.vue`) ist ein `<span>`, kein Weg zur Ansicht.
- Der Kopf der Worktree-Ansicht hat keinen Rückweg; zurück geht es nur über die Seitenleiste oder Tastatur.

## Entwurf

- `openNew` nimmt einen absoluten Worktree-Ordner an; „Im Terminal öffnen“ (Menü, Kopf) und „Neues Terminal“ in der Worktree-Ansicht öffnen die Shell dort. Abstimmung mit Ticket 15 (Shell gegen Aufräumen).
- Der Worktree-Name im Session-Kopf öffnet die Worktree-Ansicht, gestaltet wie der Ticket-Chip.
- Im Kopf der Worktree-Ansicht ein Pfad „Alle Sessions › <name>“ / “All sessions › <name>”; „Alle Sessions“ führt zurück.

## Abnahmekriterien

- [ ] „Im Terminal öffnen“ ist bei vorhandenem Ordner frei und öffnet eine Shell im Worktree; bei „fehlt“ gesperrt.
- [ ] „Neues Terminal“ in der Worktree-Ansicht startet im Worktree, im Hauptordner-Ansicht im Hauptordner.
- [ ] Ein Klick auf den Worktree im Session-Kopf öffnet seine Ansicht.
- [ ] Der Kopf der Worktree-Ansicht führt über „Alle Sessions“ zurück.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
