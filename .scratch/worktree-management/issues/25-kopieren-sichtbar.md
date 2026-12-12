---
stage: verify
---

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

- [x] Ohne `.worktreeinclude`-Treffer zeigt der Aufbau keinen Schritt „Dateien kopiert“.
- [x] Scheitert die Kopie der Ticket-Datei, zeigt der Aufbau den Schritt als gescheitert mit dem Ticket.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
- 2026-12-11, gebaut in Welle 3, Prüfung am Ende. Commits 31635d7e (Hauptprozess: Ereignis `sessions.progress` mit `kind: 'copy'`, `'nothing'` oder `{ notCopied }`), cca6cfc9 (Aufbau, Katalog, E2E-Erwartung). Entscheidung: Der Schritt bleibt in der Liste und endet ohne Treffer als „Nichts zu kopieren“ / “Nothing to copy”, statt wegzufallen. Grund: keine Zeile kommt oder geht (T6, `shownSteps`), und der Schnellstart kennt vorab keine Vorhersage wie `prepares`. „Nichts zu kopieren“ spricht nur für `.worktreeinclude` (wie das Kriterium); eine mitkopierte Ticket-Datei ändert daran nichts. Eine nicht kopierte Ticket-Datei lässt „Dateien kopieren“ als übergangen enden (rotes ✕, `skipped`) mit `copyFailed` „Nicht kopiert: <ticket>.“ (mit Punkt, wie im Katalog); der Start läuft weiter, das Protokoll bleibt. Geprüft: `npm run check:fast -- feature/worktree-ux` (476 Dateien, 5472 Tests grün, 30 übersprungen), `npx eslint` auf die geänderten Dateien ohne Befund, `npm run quality:change -- --base feature/worktree-ux` ohne neuen Befund. `npm run check` und E2E nicht gelaufen (Prüfung am Ende); `tests/e2e/fake/23-worktrees.e2e.mjs` erwartet jetzt „Nichts zu kopieren“.

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
