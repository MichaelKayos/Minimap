---
stage: verify
---
# 97: `terminals.ts` teilen; `followWorkflow` nach `workflow/`; `write-queue.ts` umbenennen; Bündel der Schreiber als Objekt

**Früher:** `technik/175`

**What to build:** terminals.ts teilen; followWorkflow nach workflow/; write-queue.ts umbenennen; Bündel der Schreiber als Objekt.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 3.4, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Smells aus dem Standards-Review nach Welle 2. **Was:** Drei Umzüge und ein Parameterobjekt in einem Paket, ein Commit je Schritt.
- `src/main/terminal/terminals.ts` (594 Zeilen) nach Gründen zur Änderung teilen, etwa Zugang und Lebenszyklus, Anhängen und Lösen, Bild und Größe. Das Objekt aus `createTerminals` bleibt die eine Stelle, die `nextAccess` ausführt.
- `followWorkflow` aus `src/main/ipc/routes/workflow.ts` nach `src/main/workflow/`, exportiert über die Einstiegsdatei; die Route reicht nur weiter.
- `src/main/workflow/write-queue.ts` ist keine Warteschlange mehr: Die Datei bekommt einen Namen nach ihrer Aufgabe (Ausgang des Schreibens, `serially` für die Vergabe von Nummern, `readEntry`). Teilt sie sich dabei natürlich, entstehen zwei Dateien.
- Das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache, das einzeln durch `write-sunset.ts` und `write-spec.ts` reist, wird ein Parameterobjekt (entschieden am 10. Dezember 2026). `UpdateChange<T>` bleibt, wie es ist.

## Abnahmekriterien

- [x] Keine Datei unter `src/main/terminal/` über 400 Zeilen; jede nennt ihre Aufgabe im Kopfkommentar.
- [x] `ipc/routes/workflow.ts` enthält keine Schleife und keinen Zustand mehr.
- [x] Keine Datei `write-queue.ts`; die Tests ziehen gespiegelt mit und ändern sich nur in den Importen.
- [x] `write-sunset.ts` und `write-spec.ts` reichen das Bündel als ein Objekt weiter; Zahl der Parameter vorher und nachher im Ticket.
- [x] `tests/unit/main/terminal/` und die Fälle aus `fixtures/session-access/` laufen ohne inhaltliche Änderung grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt auf `pol/technik-175` in vier Schritten (11743f6b, 425aa41d, fd5dedd3, 1211a633), dazu 451bceb3 (ungenutzter Export) und ein Merge von `feature/fundament` mit 99 (be4f3103, Konflikt nur in `docs/architecture.md`, beide Zeilen übernommen). Kriterien nicht abgehakt, das macht der Koordinator nach dem Prüfen der Welle.
  - **`terminals.ts` geteilt:** 594 → 391 Zeilen. Neu: `terminal-runtime.ts` (172; was eine Wirkung des Lebenszyklus an einer PTY tut, `trackPty`, `openAttachPty`, `forgetUnknown`), `attach-attempt.ts` (91; die Schritte eines Anhängens), `screen-requests.ts` (47; das Bild eines Terminals beim Umbenennen). `dispatch`, der Zustand und die Ausführung von `nextAccess` bleiben im Objekt aus `createTerminals`; die neuen Dateien bekommen `dispatch` als Funktion und führen nichts selbst aus. Die Unterdrückung von `no-restricted-imports` in `eslint-suppressions.json` zieht mit `attachCommand` von `terminals.ts` nach `terminal-runtime.ts` (gleiche Zahl, keine neue). Die zwei `throw new Failed('busy', …)` stehen unverändert in `terminals.ts` (sessions/50).
  - **`followWorkflow` nach `src/main/workflow/follow.ts`**, mit `publishConfig`, `publishTemplates`, `publishLinks`, `workflowState` und `localTemplatesFolder`, exportiert über `workflow/index.ts`. Das Prüfen vorhandener Pfade (`existing`) ist jetzt `existingEntries` in `workflow/entries.ts`. `ipc/routes/workflow.ts`: 382 → 293 Zeilen, ohne `for`, `.map` und Zustand. `workflow` darf dafür `lifecycle` kennen (`disposeAll`, `.fallowrc.main.jsonc`, ohne Kreis). `compose.ts`: nur Import und Aufruf (ohne das ungenutzte `scopeOf`).
  - **`write-queue.ts` ist fort:** Lesen von Einträgen, Prüfen von Referenzen und `writeOutcome` heißen jetzt `workflow/entries.ts` (84 Zeilen); `serially`, `queueKey`, `createSerially` und `BoardState` stehen in `workflow/board.ts`, beim Objekt, das die Warteschlange der Nummern hält. Also zwei Dateien, eine davon die schon vorhandene `board.ts`. `docs/architecture.md` und die Kommentare nennen die neuen Orte.
  - **Bündel als Objekt:** `BoardWrite` (`board.ts`: Board, Dateien, Pfad, Konfiguration, Sprache). Parameter in `write-spec.ts` und `write-sunset.ts` zusammen: vorher 55, nachher 41 (ohne die drei Einstiege: 37 → 23). Einzeln: `findFeature` 5 → 2, `writeFeatureSpec` 5 → 4, `assignEpicTo` 6 → 4, `wontfix` 7 → 3, `rewrite` 8 → 4; `SunsetContext` erweitert `BoardWrite`. `UpdateChange<T>` unverändert.
  - **Abweichung:** Die Einstiege `setFeatureSunset`, `editFeature` und `assignEpic` behalten ihre sechs Parameter und bauen das Objekt beim Eintritt einmal. Grund: Sie haben dieselbe Form wie `createTicket`, `updateTicket` und `createFeature` (nicht in diesem Paket); nur drei der sechs Schreiber umzustellen, hätte die Route uneinheitlich gemacht und rund 25 Aufrufe in `tests/unit/main/workflow/workflow.test.ts` geändert. Soll das Objekt bis in die Route reichen, dann für alle sechs Schreiber in einem eigenen Paket.
  - **Stand der Kriterien:** (1) erfüllt: größte Datei unter `src/main/terminal/` ist `terminals.ts` mit 391 Zeilen, jede Datei hat einen Kopfkommentar mit ihrer Aufgabe (`index.ts` und `terminal-pty.ts` wie zuvor). (2) erfüllt: `grep -nE "\bfor\b|while|\.map\(|^let |new Map" src/main/ipc/routes/workflow.ts` ohne Treffer. (3) erfüllt: keine `write-queue.ts`; geändert in Tests nur Importe und der Pfad in `vi.mock` (`tests/unit/main/ipc/routes/workflow.test.ts`, `tests/unit/main/workflow/workflow.test.ts`, `tests/unit/main/workflow/read-performance.test.ts`; eine eigene Testdatei für `write-queue.ts` gab es nicht). Die Fälle von `followWorkflow` bleiben in `tests/unit/main/ipc/routes/workflow.test.ts`, nur mit neuem Import, weil sie dieselbe Vorbereitung mit den Routen teilen. (4) erfüllt im Inneren der beiden Dateien, siehe Abweichung. (5) erfüllt: `git diff feature/fundament...HEAD -- tests/unit/main/terminal fixtures` ist leer; `npx vitest run --project node tests/unit/main/terminal tests/unit/shared/sessions …` grün.
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npm run build`, `npm run budget` (Exit 0); `npx vitest run --project node` über `tests/unit/main/{terminal,app,workflow,ipc/routes,quit,sessions,rename}` und `tests/unit/shared/sessions` nach dem Merge: 52 Dateien, 553 grün, 9 übersprungen (die Windows-Fälle, wie zuvor); `vitest --changed feature/fundament` (node, dom, ssr) vor dem Merge: 34 Dateien, 564 grün, 13 übersprungen; `--project lint` für `kein-zustand-auf-modulebene`, `ordner-des-hauptprozesses`, `unterdrueckungen`, `grenzen`, `richtungen`: grün; `fallow architecture --cycles`, `--boundaries` (beide Konfigurationen), `dead-code`: keine Befunde; `npm run quality:change -- --base feature/fundament`: keine neuen Befunde (CRAP ohne Abdeckung geschätzt).
  - **Nicht geprüft:** `npm run check` (volle Tests mit Abdeckung), E2E, echte App mit Terminals und Umbenennen.
- 2026-12-10, Nach Review Welle 3: Berichtigung der Parametersummen oben (Bündel als Objekt): In `write-spec.ts` und `write-sunset.ts` zusammen vorher 56, nachher 42 (nicht 55 → 41); ohne die drei Einstiege 38 → 24 (nicht 37 → 23). Vorher fehlte `featureOutcome` in der Zählung. `src/main/terminal/terminal-timings.ts` hat einen Kopfkommentar zur Aufgabe der Datei.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
