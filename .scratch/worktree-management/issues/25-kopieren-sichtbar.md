# 25: Kopieren beim Anlegen ehrlich zeigen

**What to build:** Der Schritt „Dateien kopiert“ erscheint nur, wenn es etwas zu kopieren gab, und eine Ticket-Datei, die sich nicht kopieren ließ, zeigt sich als gescheiterter Schritt.

**Type:** task

**Blocked by:** 04, 06

**Status:** ready-for-agent

Priorität P3, aus dem UX-Review vom 11. Dezember 2026 (Befunde 18, 19).

## Was passiert

- „Dateien kopiert“ erscheint ohne Prüfung von `.worktreeinclude` (`src/renderer/src/sessions/start-steps.ts`).
- Scheitert das Kopieren der Ticket-Datei, steht es nur im Log (`src/main/git/new-worktree.ts`); der Agent arbeitet dann auf der letzten committeten Fassung.

## Entwurf

- Ohne etwas zu kopieren entfällt der Schritt oder endet als „Nichts zu kopieren“ / “Nothing to copy”.
- Eine nicht kopierte Ticket-Datei: Schritt „Nicht kopiert: <ticket>“ mit dem vorhandenen `copyFailed`.

## Abnahmekriterien

- [ ] Ohne `.worktreeinclude`-Treffer zeigt der Aufbau keinen Schritt „Dateien kopiert“.
- [ ] Scheitert die Kopie der Ticket-Datei, zeigt der Aufbau den Schritt als gescheitert mit dem Ticket.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
