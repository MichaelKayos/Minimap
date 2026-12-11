# 23: Worktree-Kopie eines Tickets in den Ticket-Details und in der Vorschau

**What to build:** Die Ticket-Details zeigen wie die Board-Karte, dass das Ticket aus einem Worktree gelesen wird, und „Datei öffnen“ öffnet die Worktree-Kopie in der Vorschau der App.

**Type:** task

**Blocked by:** 12

**Status:** ready-for-agent

Priorität P2, aus dem UX-Review vom 11. Dezember 2026 (Befund 13).

## Was passiert

Die Board-Karte nennt „im Worktree <name>“ (`BoardWorktreeHint.vue`), die Ticket-Details nicht, obwohl Abhaken, Verschieben und Verknüpfen dort in den Worktree schreiben (Q10). „Datei öffnen“ öffnet eine Worktree-Kopie im Systemeditor, ein Ticket im Hauptordner in der Vorschau (`src/renderer/src/stores/workflow-board.ts`).

## Entwurf

- Derselbe Hinweis „im Worktree <name>“ im Kopf der Ticket-Details.
- „Datei öffnen“ öffnet auch die Worktree-Kopie in der Vorschau; ihr Titel nennt den Worktree.

## Abnahmekriterien

- [ ] Ticket-Details eines Tickets mit Worktree-Kopie zeigen „im Worktree <name>“.
- [ ] „Datei öffnen“ öffnet die Worktree-Kopie in der Vorschau der App, mit dem Worktree im Titel.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
