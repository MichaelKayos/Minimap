---
stage: verify
---
# 91: Wächter über den Zusammenbau; ein Helfer fürs Folgen

**Früher:** `technik/167`

**What to build:** Wächter über den Zusammenbau; ein Helfer fürs Folgen.

**Type:** task

**Blocked by:** [dateien/30](../../dateien/issues/30-explorer-haengt-waechter-neu-an.md)

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 2.3, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.3. **Was:** `FileWatcher` ist Teil von `AppParts`. Ein Helfer `follow({ read, same, publish })` (sammeln, ein Lesen zur Zeit, veraltet-Marke, gleich bleibt still, Stand-Zähler) ersetzt die drei Kopien; eine Variante mit Abfrage die vier Abfrage-Schleifen, mit längerem Abstand, solange sich nichts ändert. Ein Fake des Wächters unter `tests/fakes/` statt drei.

## Abnahmekriterien

- [x] Keine Datei außerhalb von `app/` importiert den chokidar-Adapter.
- [x] Die Schleife steht einmal; ein neues beobachtetes Ding braucht kein eigenes (Rezept in `docs/howto/`).
- [x] Ein Leistungsvertrag: Abfragen je Minute einer unveränderten Vorschau.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt (Branch `pol/technik-167`), Kriterien nicht abgehakt: `npm run check` lief hier nicht (Regel des Plans, andere Agenten auf der Maschine).
  - **Änderung:** `FileWatcher` ist `AppParts.watcher`; `app/host-parts.ts` wählt den chokidar-Adapter und gibt ihn auch an `claudeData(platform, log, watcher)`. Routen (`all.ts`, `explorer.ts`, `workflow.ts`, auch `followWorkflow`) reichen ihn weiter. Kein Standard-Import mehr in `explorer/watch.ts`, `workflow/watch.ts`, `workflow/templates.ts`, `adapters/claude-data/watch-folder.ts` (dazu `transcripts.ts`, `job-watch.ts`, `desktop-archive.ts`); die drei Ausnahmen in `eslint-suppressions.json` sind weg. Neue ESLint-Zeile `allowedModules.fileWatcher`: den chokidar-Adapter importiert nur `src/main/app/` (Typen alle), Fall in `tests/lint/grenzen.test.ts`.
  - **Helfer** `src/shared/util/follow.ts`: `follow({ read, same, publish, collectMs, pausePerRead?, holdMs?, revision?, failed })` (sammeln, ein Lesen zur Zeit, veraltet-Marke, gleich bleibt still, Stand-Zähler, `forget` für einen anderen Ordner) und `poll({ look, same?, apply, ms, failed })` (Blick, Lesen nur bei anderem Blick, Abstand 5 s lang `ms`, dann `2 × ms`, ab 30 s ohne Änderung `4 × ms`). Tests `tests/unit/shared/util/follow.test.ts`.
  - **Ersetzte Kopien:** `FolderView` in `src/main/explorer/watch.ts`, `WorkflowOfWindow` in `src/main/workflow/watch.ts`. **Ersetzte Abfrage-Schleifen:** `watchPreview` (`explorer/preview-watch.ts`), `watchCanvas` und `watchCanvasFiles` (`explorer/canvas-watch.ts`), `watchGitBranch` (`git/branch-watch.ts`).
  - **Ein Fake** `tests/fakes/file-watcher.ts` statt der drei in `tests/unit/main/explorer/watch.test.ts`, `tests/unit/main/workflow/watch.test.ts`, `tests/unit/main/adapters/claude-data/watch-folder.test.ts`; Tests, die `claudeData` bauen, bekommen ihn auch.
  - **Zahlen:** Abfragen (`stat`) je Minute einer unveränderten Vorschau: vorher 120, jetzt 50 in der ersten Minute nach einer Änderung und 30 in jeder weiteren (Leistungsvertrag in `tests/unit/main/explorer/preview-watch.test.ts`, mit falscher Uhr gezählt). Preis: Eine Änderung nach langer Ruhe erscheint nach höchstens 2 s statt 0,5 s. Dateien ohne Tests je neues beobachtetes Ding: vorher 6 bis 8, jetzt 4 (mit vorhandenem Ereignis 3, mit neuem Feld der Route 5); Rezept `docs/howto/beobachtetes-ding.md` (neu, im Index), dazu `docs/architecture.md`.
  - **Abweichungen:** Die dritte Kopie der Schleife (das Schieben der Session-Liste in `src/main/sessions/index.ts`, `push`/`pushNow`) bleibt: andere Form (mehrere Fenster, kein Vergleich, `pushNow` wartet) und Paket 2.6 arbeitet parallel an `sessions`. Die Status-Abfrage der Sessions (`sessions/activity.ts`, sessions/47) bleibt unverändert mit ihrer Regel. Der Fake hält sich an den Vertrag „nach `close()` nichts mehr“; der Fall in `watch-folder.test.ts`, der danach noch meldete, prüft das Verwerfen in `watchFolder` darum nicht mehr selbst.
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npm run check:fast`, `npx vitest run --project node tests/unit/main tests/unit/shared` (205 Dateien grün), Lint-Tests `grenzen`, `luecken-der-regeln`, `unterdrueckungen`, `npm run build`, `npm run quality:change -- --base feature/fundament` (keine neue Blockade; zwei Warnungen zur Komplexität in unveränderten Funktionen von `workflow/templates.ts` und `ipc/routes/workflow.ts`).
  - **Nicht geprüft:** `npm run check` (Abdeckung, Budget), E2E, die App von Hand (Vorschau, Canvas, Branch, Board und Explorer im echten Fenster), Windows und macOS.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Kriterium 2 nur teilweise: Die Schleife der Sessionliste (`push`/`pushNow` in `sessions`) folgt noch nicht `follow`/`poll`. Darum nicht in der Prüfspalte.
- 2026-12-10, entschieden mit Luis: Die Schleife der Sessionliste wird ein Paket in Welle 3; das Ticket bleibt bis dahin in seiner Spalte.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Kriterium 2 mit sessions/49 erfüllt (Sessionliste über `follow`); alle Kriterien erfüllt, in die Prüfspalte.
