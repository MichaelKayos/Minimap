# 08: Ein Ablauf für das Beenden: die Rückfrage als erster Schritt

**Früher:** `technik/120`

**What to build:** Nach `architecture/38` gibt es eine Pipeline für `will-quit`, aber die Rückfrage davor ist ein zweiter Zustandsautomat: `quit.ts` bricht `before-quit` ab und ruft `app.quit()`, `quit-pipeline.ts` tut dasselbe für `will-quit`, und `compose.ts:187` hat ein drittes `app.quit()`. Der Zustand liegt in drei Modulen. Tauri kennt mit `ExitRequested` nur ein Ereignis.

**Type:** task

**Blocked by:** 05

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 2.

## Entwurf

- Ein `quitFlow` in `src/main/app/`: Schritt 1 ist die Rückfrage (abbrechbar), dann die Schritte der Pipeline, dann genau ein Beenden. Beide Electron-Ereignisse geben nur dorthin ab.
- Zustand an einer Stelle statt `allowed`/`asking` (`quit.ts:109-110`), `quitting` (`windows.ts:41`) und `state` in der Pipeline.
- Die Schrittliste wird exportiert; `quit-pipeline.test.ts:137-153` kopiert sie heute.
- Das Schließen eines Fensters mit ungespeicherten Änderungen (`windows.ts:55-66`) nutzt dieselbe Frage.

## Abnahmekriterien

- [x] `app.quit()` steht an genau einer Stelle in `src/main` (Lint-Test).
- [x] Tests: zweites Beenden während der Frage, während des Abbaus und nach einem Abbruch; ein hängender Schritt läuft in seine Grenze.
- [x] Der Test nutzt die exportierte Schrittliste.
- [x] E2E-Stufe `fake` ist grün (Fälle zum Beenden).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt (Linux; nichts auf Windows, macOS, per E2E oder in der gestarteten App geprüft).
  - `src/main/app/quit-flow.ts` (vorher `quit-pipeline.ts`, per `git mv`): `quitFlow(app, { ask, steps, log, stepLimitMs })` meldet sich für `before-quit` und `will-quit` an. Ein Zustand `phase` (`idle`, `asking`, `allowed`, `running`, `done`) ersetzt `allowed`/`asking` in `quit.ts`, `quitting` in `windows.ts` und `state` der Pipeline. Ein Beenden während der Frage merkt sich der Ablauf (`again`) und fragt nach „Abbrechen“ noch einmal, wie vorher. Das einzige `app.quit()` steht dort; `request()` geht über die Rückfrage, `isQuitting()` sagt den Fenstern, dass sie nicht mehr fragen.
  - `appQuitSteps({ terminals, finishRecording, pty })` ist die exportierte Schrittliste; `compose.ts` und `tests/unit/main/app/quit-flow.test.ts` (vorher `quit-pipeline.test.ts`) nutzen sie. `TerminalDrain` in `quit-drain.ts` ist dafür exportiert.
  - `quit.ts`: Statt `askBeforeQuit` gibt es `mayQuit(deps)`, den ersten Schritt; kein Import von `electron` und `windows.ts` mehr. Darum sind der Eintrag in `eslint-suppressions.json` und die Zeile in `tests/lint/unterdrueckungen.test.ts` gestrichen (die Liste wird nur kürzer).
  - Lint-Test in `tests/lint/grenzen.test.ts`: Jede Zeile mit `.quit()` außerhalb von Kommentaren in `src/main` (ohne Tests) steht nur in `main/app/quit-flow.ts`. Damit die Regel auch Umwege sieht, heißt `quit` in `app/window-lifecycle.ts` jetzt `requestQuit` (bekommt `quitting.request`).
- Abweichungen vom Entwurf und Auslegung:
  - Nach architecture/61 holt die Frage ihre Seiten über `windowRegistry()`; daran ändert sich nichts. `compose.ts` ruft `quitFlow` nach `provideWindowRegistry`, der Zustand bleibt trotzdem im Ablauf. architecture/57 (`pty.shutdown()` beendet jedes Terminal mit `host-lost`) bleibt der letzte Schritt, unverändert. architecture/62 berührt den Ablauf nicht.
  - „Das Schließen eines Fensters … nutzt dieselbe Frage“: so ausgelegt, dass `windows.ts` keinen eigenen Zustand `quitting` mehr hat. Es fragt beim Schließen weiter mit `askToLeave` (dieselbe Frage, die `mayQuit` je Fenster stellt) und erfährt über `closeWithoutAskingWhen(quitting.isQuitting)` aus dem Ablauf, ob die App schon endet. `main` darf `app/` nicht importieren (fallow-Grenzen), darum reicht `compose` die Abfrage herein. Das eigene `confirmed`/`asking` je Fenster blieb: Es gehört zum einzelnen Fenster, nicht zum Beenden.
  - Nicht zurückgesetzt wird weiterhin `allowed`: Bricht nach der beschlossenen Rückfrage etwas anderes das Beenden ab (Electron meldet das nicht), fragt das nächste Beenden nicht mehr. Heute hält nach der Frage nichts ein Fenster offen (`CanvasView.vue` gibt aus `beforeunload` bewusst nichts zurück). Nicht geändert, da ohne Ereignis von Electron nicht erkennbar.
  - Der Fehler einer werfenden Rückfrage steht jetzt über den Port `logger.error('App beenden', …)` im Protokoll statt über `logError` aus `quit.ts`; gleiche Zeile.
- Tests: `quit-flow.test.ts` mit falschem `app` (erst `before-quit`, dann `will-quit`, wie Electron): zweites Beenden während der Frage (nach „Abbrechen“ neue Frage, nach „weiterlaufen“ keine), während des Abbaus (keine zweite Frage, Schritte nicht doppelt), nach einem Abbruch (fragt wieder), werfende Frage, `request`, hängender Schritt in seiner Grenze (falsche Zeitgeber), werfende Schritte, und die exportierte Schrittliste gegen `fakePtyPort` (macOS/Linux und Windows). `quit.test.ts` prüft `mayQuit` direkt.
- `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0, 434 Testdateien; fallow berichtend). Ein erster Lauf scheiterte an `fallow dead-code`: „Unused type exports: src/main/app/quit-flow.ts :40 QuitFlow“; Export entfernt, danach grün. `npm run quality:change -- --base feature/fundament`: „No issues in 16 changed files“. Nach dem Rebase auf `feature/fundament` (user-interface/04, Reviews 109 und 114) beide Läufe wiederholt: `npm run check` grün (434 Testdateien), `quality:change` „No issues in 17 changed files“.
- Offen: E2E-Stufe `fake` (Fälle zum Beenden) nicht selbst laufen lassen, das macht die Koordination je Welle; Kriterium bleibt darum offen, `stage` unverändert.
- 2026-12-09, Review: hält. Ein `app.quit()` in `src` (nur `main/app/quit-flow.ts`); der Lint-Test in `tests/lint/grenzen.test.ts` scheitert bei einem zweiten (Mutation in `menu.ts` geprüft, zurückgesetzt). Zustand nur noch in `quit-flow.ts` (`phase`, `again`); `quit.ts` ohne Zustand, `windows.ts` fragt den Ablauf über `closeWithoutAskingWhen`, das `confirmed`/`asking` dort gehört zum einzelnen Fenster. Alle Fälle aus `quit-pipeline.test.ts` (ohne wartenden Schritt, zwei wartende Schritte mit zweitem Beenden, werfende Schritte, Zeitgrenze, Schrittliste macOS/Linux und Windows) haben ihr Gegenstück in `quit-flow.test.ts`, dazu die Fälle der Frage aus `quit.test.ts` (zweites Beenden während der Frage, nach Abbruch, werfende Frage); `window-all-closed` geht über `requestQuit`. `npx vitest run tests/unit/main/app tests/unit/main/quit.test.ts tests/unit/main/windows.test.ts tests/lint`: 25 Dateien, 236 Tests grün. Wellenlauf bei 5b1443a (enthält 3053a05): `npm run check` und `npm run test:e2e` grün (Stufe `fake` 100 bestanden, 6 übersprungen; `real`, `sprache`, `englisch` grün), nur Linux. Keine neuen Unterdrückungen; der Eintrag für `src/main/quit.ts` ist gestrichen, die Liste in `unterdrueckungen.test.ts` nur kürzer.
