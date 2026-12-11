---
stage: verify
---

# 18: Sichtbar machen, warum Aufräumen nicht geht; ein Maßstab für Zustand und Prüfung

**What to build:** Steht ein Worktree auf „zusammengeführt“, sieht der Nutzer entweder „Aufräumen“ oder als Wort, warum es nicht geht; Zustand und Prüfung beim Aufräumen messen gegen dieselbe Basis.

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

Priorität P1, aus dem UX-Review vom 11. Dezember 2026 (Befunde 2, 3, 15).

## Was passiert

- Die Session aus „Zusammenführen …“ läuft im Worktree und bleibt danach „frei“. Weil eine Session im Raster das Aufräumen sperrt (`WorktreeList.vue`, `WorktreeTop.vue`, `worktree-cleanup.ts` im Hauptprozess), endet der übliche Weg „per Session zusammenführen, dann aufräumen“ mit „zusammengeführt“ und ohne Knopf. Der gesperrte Menüpunkt sagt nicht, warum.
- Der Zustand vergleicht mit der gemerkten Basis (`src/main/git/worktree-list.ts`), die Prüfung beim Aufräumen mit dem aktuellen `HEAD` des Hauptordners. Hat der Hauptordner den Branch gewechselt, steht „zusammengeführt“ da, und das Aufräumen scheitert mit „Der Branch steckt nicht im Branch des Hauptordners“.
- Nach Erfolg schließt die Rückfrage still, die Ansicht springt zu „Alle Sessions“. „Der Branch blieb“ und „nach zu langer Zeit abgebrochen“ bieten keinen nächsten Schritt; „Git hat das Entfernen verweigert“ nennt Git's Grund nicht.

## Entwurf

- Gesperrt mit Wort: „Aufräumen · 1 Session läuft“ / “Clean up · 1 session running” im Kopf der Ansicht und im Menü.
- Die Rückfrage nennt laufende Sessions unter „Wird beendet“ / “Will be ended” und beendet sie vor dem Aufräumen (nur freie Sessions; eine arbeitende sperrt weiter).
- Ein Maßstab: Aufräumen nur anbieten, wenn die Basis der im Hauptordner ausgecheckte Branch ist; sonst Zustand „zusammengeführt in main · Hauptordner auf feature-x“ / “merged into main · main folder on feature-x”, ohne Knopf. Alternative: `branch -d` gegen die Basis prüfen und die HEAD-Prüfung fallen lassen.
- Nach Erfolg eine Meldung „<name> aufgeräumt“ / “<name> cleaned up”. Bei `branch-kept` ein Knopf „Branch löschen …“ / “Delete branch …”, bei `timeout` ein freigegebenes „Erneut versuchen“ / “Try again”, bei `remove-refused` die erste Zeile von Git's stderr.

## Entscheidungen (Interview 2026-12-11)

- **Sessions:** Die Rückfrage nennt freie Sessions im Worktree unter „Wird beendet“ / “Will be ended” und beendet sie vor dem Aufräumen. Arbeitet eine oder braucht sie den Nutzer, bleibt Aufräumen gesperrt mit „Aufräumen · n Session(s) läuft/laufen“.
- **Maßstab:** „Aufräumen“ nur, wenn die Basis im Hauptordner ausgecheckt ist. Sonst Zustand „zusammengeführt in <basis> · Hauptordner auf <branch>“ und stattdessen „Worktree entfernen …“ (Branch bleibt, Ticket 17).

## Abnahmekriterien

- [x] Nach „Zusammenführen …“ per Session sieht der Nutzer entweder „Aufräumen“ oder „Aufräumen · n Session(s) läuft/laufen“, nie einen stumm gesperrten Punkt.
- [x] Zeigt die Liste „zusammengeführt“ mit Knopf, scheitert das Aufräumen nicht an `unmerged`.
- [x] Erfolg meldet sich mit „<name> aufgeräumt“; `branch-kept`, `timeout` und `remove-refused` bieten je den nächsten Schritt oder Git's Grund.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.

**2026-12-11:** Gebaut in Welle 2, Prüfung am Ende (Commits `afcfd235`, `cbebdee6`, `93d6b254` auf `feature/worktree-ux-18`).
- Was einen Worktree hält, steht in `src/shared/git/worktree-holds.ts` (Fälle in `fixtures/git/worktree-holds.json`). Eine freie Session im Hintergrund oder in der App endet. Eine arbeitende Session, eine, die den Nutzer braucht, eine, die gerade fortgesetzt wird, und ein offenes Terminal sperren.
- Die Rückfrage schickt die IDs der Sessions unter „Wird beendet“ mit. Der Hauptprozess beendet nur diese und nur, wenn sie frisch geprüft noch frei sind (`stopIfFree` in `src/main/quit/stop.ts`, über die Route gereicht, weil `git` nicht `quit` importieren darf). Sonst verweigert er mit `running`, und nichts ist geändert. Dasselbe gilt für „Worktree entfernen …“.
- Ein Maßstab: `baseCheckedOut` in `src/shared/git/worktree-cleanup.ts` gilt für das Angebot und für die Prüfung (neuer Grund `base-elsewhere`). Die Sicht trägt dazu `offBase` (`WorktreeView`), gesetzt in `worktree-watch.ts`. Neben der Basis ersetzt „Worktree entfernen …“ das „Aufräumen“, auch für „zusammengeführt“.
- „Branch löschen …“ nach `branch-kept` nutzt `git.deleteKeptBranch`, nur mit `branch -d`. Gelöscht wird nur ein Branch, den das Aufräumen in diesem Lauf behielt. `remove-refused` zeigt Git's erste Zeile, wie in Ticket 17; das prüfen die Dialogtests.
- Abweichungen:
  - Im Menü ⋯ bleibt „Aufräumen“ an nicht zusammengeführten Worktrees grau, ohne Wort. Kein Grund trifft dort zu, und die Reihenfolge im Clickdummy bleibt.
  - Im Kopf steht ein gesperrtes „Worktree entfernen …“ nur dort, wo es „Aufräumen“ ersetzt.
  - Der Kopf einer Session zeigt weiter das kurze „zusammengeführt“.
  - Kein neuer E2E-Fall. `25-worktree-aufraeumen.e2e.mjs` gelesen; seine Schritte gelten weiter.
- Ungeprüft gegen ein echtes `claude`: Nach `claude stop` lässt die erneute Prüfung eine Session zu, die die Liste noch als frei zeigt. Ob der Prozess dann schon aus dem Ordner ist, bevor `git worktree remove` läuft, zeigt nur ein echter Lauf; unter Windows könnte das Entfernen sonst halb scheitern.
- Prüfungen: `npm run check:fast -- feature/worktree-ux`: Typecheck, oxlint und 5793 Tests grün. Ein Test lief unter Last in sein Zeitlimit (`setup.test.ts`, „Startvorlagen“); allein ist er grün. `npm run quality:change -- --base feature/worktree-ux`: „No introduced issues“. ESLint der geänderten Dateien ohne Befund. `worktree-watch.ts` hat 394 Codezeilen. `npm run check` und E2E liefen nicht (Auftrag: Prüfung am Ende).

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
