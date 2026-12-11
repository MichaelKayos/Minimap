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

- [ ] Nach „Zusammenführen …“ per Session sieht der Nutzer entweder „Aufräumen“ oder „Aufräumen · n Session(s) läuft/laufen“, nie einen stumm gesperrten Punkt.
- [ ] Zeigt die Liste „zusammengeführt“ mit Knopf, scheitert das Aufräumen nicht an `unmerged`.
- [ ] Erfolg meldet sich mit „<name> aufgeräumt“; `branch-kept`, `timeout` und `remove-refused` bieten je den nächsten Schritt oder Git's Grund.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
