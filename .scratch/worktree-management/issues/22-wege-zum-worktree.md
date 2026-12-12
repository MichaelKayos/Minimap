---
stage: verify
---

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

- [x] „Im Terminal öffnen“ ist bei vorhandenem Ordner frei und öffnet eine Shell im Worktree; bei „fehlt“ gesperrt.
- [x] „Neues Terminal“ in der Worktree-Ansicht startet im Worktree, im Hauptordner-Ansicht im Hauptordner.
- [x] Ein Klick auf den Worktree im Session-Kopf öffnet seine Ansicht.
- [x] Der Kopf der Worktree-Ansicht führt über „Alle Sessions“ zurück.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
- 2026-12-11, gebaut in Welle 1, Prüfung am Ende. Commits `fccde514` (Hauptprozess: `shell.open` mit `worktree`, geprüft gegen `rootsOf` mit `sameFolder`, sonst `no-folder`), `19013d51` (Shell im Worktree an Menü, Kopf und Karte; Rückweg „Alle Sessions › Name“), `a5a0519b` (Worktree im Session-Kopf als Chip zur Ansicht), `a28edf1a` (E2E-Fall in `tests/e2e/fake/23-worktrees.e2e.mjs`, nicht ausgeführt), `412c5d5c` (Chip als Klasse `.chip-button`). Geprüft mit `check:fast` (Typprüfung, oxlint), den berührten Unit-Tests, ESLint und `quality:change` gegen `feature/worktree-ux`; nicht mit `npm run check` und E2E. Zusammenspiel mit Ticket 15: Das Aufräumen (`sessionRunningIn` in `src/main/git/worktree-cleanup.ts`) zählt keine Shells; „Im Terminal öffnen“ ist jetzt frei, der Fall aus 15 ist also über die Oberfläche erreichbar. 15 nimmt an, der Menüeintrag bleibe gesperrt; das gilt nicht mehr.

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
