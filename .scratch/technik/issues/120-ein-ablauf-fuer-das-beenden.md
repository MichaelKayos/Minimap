# 120: Ein Ablauf für das Beenden: die Rückfrage als erster Schritt

**What to build:** Nach `72` gibt es eine Pipeline für `will-quit`, aber die Rückfrage davor ist ein zweiter Zustandsautomat: `quit.ts` bricht `before-quit` ab und ruft `app.quit()`, `quit-pipeline.ts` tut dasselbe für `will-quit`, und `compose.ts:187` hat ein drittes `app.quit()`. Der Zustand liegt in drei Modulen. Tauri kennt mit `ExitRequested` nur ein Ereignis.

**Type:** task

**Blocked by:** 97

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Ein `quitFlow` in `src/main/app/`: Schritt 1 ist die Rückfrage (abbrechbar), dann die Schritte der Pipeline, dann genau ein Beenden. Beide Electron-Ereignisse geben nur dorthin ab.
- Zustand an einer Stelle statt `allowed`/`asking` (`quit.ts:109-110`), `quitting` (`windows.ts:41`) und `state` in der Pipeline.
- Die Schrittliste wird exportiert; `quit-pipeline.test.ts:137-153` kopiert sie heute.
- Das Schließen eines Fensters mit ungespeicherten Änderungen (`windows.ts:55-66`) nutzt dieselbe Frage.

## Abnahmekriterien

- [ ] `app.quit()` steht an genau einer Stelle in `src/main` (Lint-Test).
- [ ] Tests: zweites Beenden während der Frage, während des Abbaus und nach einem Abbruch; ein hängender Schritt läuft in seine Grenze.
- [ ] Der Test nutzt die exportierte Schrittliste.
- [ ] E2E-Stufe `fake` ist grün (Fälle zum Beenden).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
