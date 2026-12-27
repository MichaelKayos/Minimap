---
stage: build
---
# 82: Zähler `revision` in den Ständen von Sessions, Board und Explorer

**Früher:** `technik/149`

**What to build:** `67` hat `followValue` gebaut: erst anmelden, dann fragen, eine Antwort nach einem Ereignis wird verworfen. Die Option `revision` lässt `followValue` zudem nur Stände annehmen, die neuer sind als der zuletzt angenommene; getestet ist das nur am Helfer. Die Stände, die als Ganzes kommen, tragen den Zähler noch nicht: Sessions (`sessions.changed`, ein bloßes `Session[]`), Board (`workflow.snapshot`) und Explorer-Ordner (`explorer.listing`). Ein älterer Stand, der nach einem neueren ankommt, überschreibt ihn darum weiter. Dieses Ticket gibt ihnen den Zähler und nutzt ihn im Renderer.

**Type:** task

**Status:** resolved

Bezug: [126](67-follow-value-und-stand-zaehler.md), Kommentar "Abweichung vom Entwurf"; [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Vertrag:** Die drei Stände bekommen `revision: number` (ganzzahlig, wächst je Quelle streng). Sessions werden dafür ein Objekt `{ revision, sessions }` statt `Session[]`; Board und Explorer-Ordner bekommen ein Feld daneben. Die Schemas in `src/shared/contract/sessions.ts`, `workflow.ts` und `explorer.ts` (seit `66` Valibot) und das Manifest ziehen mit; die Anfrage, die den Anfangswert liefert, trägt denselben Zähler.
- **Hauptprozess:** Jede Quelle zählt selbst hoch, wenn sie einen neuen Stand veröffentlicht: Sessions-Liste (`src/main/sessions/`), Board je Fenster (`src/main/workflow/watch.ts`), Explorer je beobachtetem Ordner (`src/main/explorer/watch.ts`). Der Zähler ist kein Zustand auf Modulebene, sondern hängt am Objekt, das `compose` baut (Regel aus `65`, Lint-Test `tests/lint/zustand-auf-modulebene.test.ts`).
- **Renderer:** `stores/sessions.ts`, die Board-Stelle in `stores/workflow.ts` und der Explorer-Store geben `followValue` die Option `revision`. Der Explorer folgt heute ohne `followValue`; falls er dafür umgestellt werden muss, gehört das dazu.
- **Fakes:** `tests/support/fake-transport.ts`, `tests/web/sample-data.ts` und `tests/e2e`-Fixtures liefern den Zähler mit.

## Abnahmekriterien

- [x] Sessions, Board und Explorer-Ordner tragen `revision` im Vertrag; Schemas und Manifest sind angepasst.
- [x] Je Quelle ein Test im Hauptprozess: aufeinanderfolgende Stände haben steigende `revision`.
- [x] Je Store ein Test: ein Stand mit älterer `revision`, der nach einem neueren ankommt, ändert nichts.
- [x] `tests/lint/zustand-auf-modulebene.test.ts` zählt nicht mehr als vorher.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `67` (der Zähler fehlt in den Nutzlasten).
- 2026-12-09, umgesetzt:
  - **Vertrag:** `revision` (`src/shared/contract/values.ts`, ganzzahlig ab 0). `sessions.list` und `sessions.changed` liefern `SessionList` (`{ revision, sessions }`, `src/shared/session.ts`); `workflow.snapshot` ist `PublishedWorkflowSnapshot` (`WorkflowSnapshot` mit `revision`, `src/shared/workflow/model.ts`; der Typ `WorkflowSnapshot` selbst bleibt ohne Zähler, damit Store und Tests, die ihn von Hand setzen, unverändert bleiben); `ExplorerListing` hat `revision`. Das Manifest entsteht aus den Schemas; `tests/unit/main/ipc/contract-manifest.test.ts` prüft den Zähler in den vier Einträgen.
  - **Hauptprozess:** Sessions: `let revision` im Abschluss von `createSessions` (`src/main/sessions/index.ts`); vergeben, *bevor* gelesen wird, je Lauf von `push` einer für alle Fenster, je Anfrage einer (`environmentList`, neu; die Route `sessions.list` nutzt sie, ohne Umgebung `{ revision: 0, sessions: [] }`). Board: Feld `revision` an `WorkflowOfWindow` (`src/main/workflow/watch.ts`), hochgezählt nur, wenn ein Stand wirklich hinausgeht. Explorer: Feld an `ExplorerOfWindow` (`src/main/explorer/watch.ts`), an `FolderView` als `nextRevision` gereicht, hochgezählt nur beim `publish`. Kein Zustand auf Modulebene; der Lint-Test bleibt bei 24.
  - **Renderer:** `stores/sessions.ts` gibt `followValue` die Option `revision`.
- Abweichung vom Entwurf: Board und Explorer haben keine Anfrage, die den Anfangswert liefert (`workflow.show` antwortet ohne Wert, `explorer.showFolders` ist eine Nachricht); der Stand kommt nur als Ereignis. `followValue` passt dort nicht, ohne eine Anfrage zu erfinden. Darum prüfen `stores/workflow.ts` (`seenRevision` in `follow`, vor dem Anhalten im E2E-Build) und `stores/explorer.ts` (je Ordner gegen die `revision` des gespeicherten Stands) den Zähler selbst. Der Satz „die Anfrage, die den Anfangswert liefert, trägt denselben Zähler“ gilt damit nur für Sessions.
- Abweichung: Der Explorer-Zähler gilt je Fenster für alle Ordner, nicht je Ordner: Ein zugeklappter und wieder aufgeklappter Ordner bekommt eine neue `FolderView`; ein Zähler je Ordner finge dann wieder bei 1 an. Je Ordner wächst er so weiterhin streng.
- Fakes: `tests/support/fake-transport.ts` brauchte keine Änderung (er prüft nur gegen den Vertrag); `tests/web/sample-data.ts` und die Tests, die die drei Stände senden, liefern den Zähler. E2E: `tests/e2e/minimap.e2e.mjs` liest `sessions.list()` nun über `.sessions` (zwei Stellen); weitere E2E-Fixtures tragen keinen dieser Stände.
- Läufe (Linux): `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (482 Testdateien, 5302 Tests); `npm run test:pty` Exit 0; `npm run quality:change -- --base feature/fundament` Exit 0, „No introduced issues in 29 changed files“.
- Offen: Kriterium „E2E-Stufe `fake` ist grün“ nicht geprüft; E2E läuft beim Koordinator nach dem Merge. Darum bleibt das Ticket in `build`. Nichts für Windows oder macOS geprüft.
- 2026-12-09, Review: Alle Kriterien halten. Vertrag, Schemas und Manifest tragen `revision` (`contract-manifest.test.ts`); je Quelle ein Test mit steigender `revision` (Sessions über `push` und `environmentList`, Board je Fenster auch nach Wechsel des Basisordners, Explorer je Fenster auch nach Zu- und Aufklappen); je Store ein Test, der ältere Stände verwirft. Gegenprobe: Ohne die Prüfung in `stores/workflow.ts` bzw. `stores/explorer.ts` schlägt der jeweilige neue Test fehl. Lint-Test bleibt bei 24, keine Zähler auf Modulebene, keine neuen Unterdrückungen, keine abgeschwächten Tests. Die gezielten Tests (8 Dateien, 49 Tests) sind grün. E2E: Lauf des Koordinators an 37891c2c, `npm run test:e2e` Exit 0, Stufe `fake` 103 bestanden, 6 übersprungen; damit ist das E2E-Kriterium abgehakt. Die Abweichung (Board und Explorer ohne `followValue`, eigene Prüfung im Store, weil es keine Anfrage mit Anfangswert gibt) ist begründet und erfüllt die Kriterien, die nur das Verwerfen älterer Stände verlangen; der Entwurfssatz zu `followValue` gilt nur für Sessions. Ein Bereich beginnt im Hauptprozess nur mit einer neu geladenen Seite neu (`endScopeOf` hat keine Aufrufer), sodass der Zähler im Store nie gegen einen zurückgesetzten Zähler steht.
