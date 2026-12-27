---
stage: verify
---

# 03: Overlay-Stapel, `useWindowKey` und eine Basis für Dialoge

**Früher:** `technik/137`

**What to build:** Rund 17 Schalter „offen“ in vier Stores, neun `keydown`-Zuhörer am Fenster mit je eigenem Schutz und acht Abfragen von `document.querySelector('dialog:modal')` entscheiden, wer eine Taste bekommt. Zehn `<dialog>`-Hüllen, davon acht von Hand gebaut. Ein Stapel der offenen Overlays ersetzt das.

**Type:** task

**Blocked by:** app-rahmen/34

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- Stellen: `stores/workflow.ts:280-286,366`, `stores/terminals.ts:210-234,1188` (Abfrage des DOM in einem Store).
- Ein Modul `overlays` (Stapel mit Kennung und Art); jeder Dialog, jedes Menü und jede Suche meldet sich an und ab.
- `useWindowKey(handler, { capture })`: meldet am Fenster an, fragt den Stapel und meldet mit dem Besitzer ab (`onScopeDispose`). Die neun Zuhörer nutzen es.
- Eine Dialog-Basis (aus `workflow/WorkflowDialog.vue`, das schon zehn Nutzer hat) für die acht von Hand gebauten; das Flag `answered` (`LinkQuestionDialog.vue:16`, `StopQuestionDialog.vue:17`, `QuitQuestionDialog.vue:18`, `workflow/StartQuestionDialog.vue:31`) steckt in der Basis.
- Natives `<dialog>` mit `showModal` bleibt.

## Abnahmekriterien

- [x] Kein `document.querySelector('dialog:modal')` mehr in `src/renderer`.
- [x] Kein `window.addEventListener('keydown', …)` außerhalb von `useWindowKey` (Lint-Test).
- [x] Alle `<dialog>` nutzen die Basis.
- [x] Test: Esc schließt nur das oberste Overlay, für jede Paarung aus Dialog, Menü, Suche und Leseansicht.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, Umsetzung (Linux):
  - **Stapel:** `stores/overlays.ts` (`useOverlaysStore`): `stack` (`{ id, kind }`, Art `dialog | menu | search | picker`), `top`, `covered`, `open(kind)`, `close(overlay)`, `has(...kinds)`, `topAt(event)`. `topAt` hält je Tastenereignis den Stand fest, als die Taste ankam: Ein Menü, das bei Esc schon im eigenen Zuhörer schließt, nimmt die Taste der Ansicht darunter trotzdem.
  - **Anmelden:** `composables/use-overlay.ts`: `useOverlay(kind, open?)` meldet beim Aufbau an (ein Dialog im Dialog liegt so über seinem Rahmen), mit `open` nur solange es offen ist, und mit dem Besitzer ab (`onScopeDispose`); gibt `{ isTop(event?) }` zurück.
  - **Tasten:** `composables/use-window-key.ts`: `useWindowKey(handler, { capture?, type?: 'keydown' | 'keyup', owner?, always? })`. Ohne `owner` gehört die Taste der Ansicht und kommt nur an, wenn kein Overlay offen ist; mit `owner` nur, wenn dieses oben liegt; `always` auch unter einem Overlay (nur Alt für das App-Menü in `TitleBar.vue`, wie bisher). Anmelden beim Einhängen (Reihenfolge am Fenster wie bisher: Kinder vor Eltern), abmelden mit dem Besitzer. Alle zehn Zuhörer (neun `keydown`, ein `keyup`) nutzen es: FilePreview, ReadingView, CanvasView, EnvironmentView, TitleBar (2), SessionPicker (`owner`), FeatureList, WorkflowBoard, use-view-history.
  - **Dialog-Basis:** `components/ModalDialog.vue`: natives `<dialog>` mit `showModal`, im Stapel (`kind`: `dialog` oder `search`), Esc und `close` des Browsers melden `close`; `busy` (Esc schließt nicht, schließt der Browser ihn, geht er wieder auf), `once` (Rückfrage, das frühere Flag `answered`; Slot `answer(run)` führt nur die erste Antwort aus), `required` (Verschwinden ohne Antwort zählt als `close`), `returnFocus`. Darauf gebaut: `WorkflowDialog.vue` (neu `once`, Slot `actions` gibt `answer` weiter) und die acht von Hand gebauten (AskDialog, ClaudeTroubleshootDialog, FileSearch, LinkQuestionDialog, NewSessionDialog, QuitQuestionDialog, RenameDialog, StopQuestionDialog). `StartQuestionDialog.vue` nutzt `once`. Kein `<dialog>`-Element mehr außerhalb von `ModalDialog.vue`.
  - **Menüs:** `ContextMenu.vue` meldet sich an; `popup-menu.ts` zog als Composable nach `composables/use-popup-menu.ts` und meldet sich an, solange das Menü offen ist (FolderSwitcher, BoardNewMenu, TicketStatusMenu). Damit fällt sein Eintrag aus `eslint-suppressions.json` (die Liste wird kürzer).
  - **DOM-Abfragen:** `dialogs.openSearch` fragt den Stapel (`has('dialog', 'search')`), `TicketDetails.vue` `overlays.topAt(event)`. `handlesEscape`, `closesDrawerOn` und `isSearchKey` verloren ihre Parameter für Dialoge. Was bleibt: `:root:has(dialog:modal)` in der CSS von `App.vue` (kein Aufruf).
  - **Lint:** `no-restricted-syntax` meldet `addEventListener('keydown' | 'keyup' | 'keypress', …)` an `window`, `document`, `globalThis`, `self` und ohne Objekt in `src/renderer`, außer in `use-window-key.ts`; Test `tests/lint/fenster-tasten.test.ts`.
  - **Test der Paarungen:** `tests/unit/renderer/src/components/overlay-stack.test.ts` mit echten Komponenten in einem Dokument: Leseansicht (ReadingView) unten, darüber Dialog (StopQuestionDialog), Menü (ContextMenu), Suche (FileSearch), jede allein und jede über jeder anderen (9 Fälle). Esc wie im Browser (`keydown` am Fokus, unbehandelt danach `cancel` am `<dialog>`): Nur das oberste schließt. Gegenprobe: Ohne die Abfrage des Stapels in `useWindowKey` scheitern die drei Fälle mit dem Dialog oben (die Leseansicht ginge mit); Menü und Suche halten Esc schon selbst an. Dazu Tests für Store, `useOverlay`, `useWindowKey` und `ModalDialog`.
  - **Abweichungen im Verhalten:** (1) Ein Menü oder das Popup mit dem Raster sperrt jetzt auch die Tasten der Ansicht (Strg+F Session-Suche, Alt+←/→, N und / im Board, Tasten der Canvas, Esc der Schublade); vorher kannte etwa die Session-Suche nur `dialog:modal`. (2) Workflow-Dialoge mit `busy` gehen wieder auf, wenn der Browser sie während des Schreibens schließt (wie bisher nur „Umbenennen“); vorher meldeten sie `close`. (3) AskDialog, ClaudeTroubleshootDialog und FileSearch reagieren jetzt auch auf `close` des Browsers (etwa zweimal Esc); vorher blieben sie geschlossen, aber eingehängt. (4) **Budget des Einstiegs:** Der erste Lauf von `npm run check` scheiterte nur daran: `src/renderer/src/main.ts: 1257917 Bytes laden vor dem ersten Bild, erlaubt sind 1254642`. Vorher 1251726 Bytes, diese Änderung +6191. Statt das Budget anzuheben, lädt `EnvironmentDialogs.vue` die Dateisuche per `defineAsyncComponent` erst beim ersten Öffnen (jetzt 1237090 Bytes). Folge: Beim ersten Strg+P erscheint die Suche einen Augenblick später, und bis sie geladen ist, liegt sie noch nicht im Stapel.
  - **Nicht angefasst:** Die Schalter „offen“ in den Stores bleiben (sie steuern das Anzeigen, nicht mehr die Tasten); `planGo` in `EnvironmentView.vue` (Gehe zu) fragt weiter `dialogOpen`, `searchOpen`, `renameId`, ein Fall für 05. `choosing` in `TicketReferences` bleibt ein eigener Schalter. Die Farbauswahl in `ConfigColorPicker.vue` ist ein natives `popover="auto"` im Konfigurationsdialog und nicht im Stapel.
  - **Nicht geprüft:** E2E und die gestartete App (Esc und `cancel` in Chromium, Rückgabe des Fokus, die nachgeladene Dateisuche), Windows, macOS. Der E2E-Fall aus app-rahmen/34 sollte weiter durchlaufen; den Lauf macht der Koordinator nach dem Merge.
  - Nach dem Rebase auf feature/fundament (02507f54, mit performance/03): `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (479 Testdateien, 5285 Tests bestanden, 15 übersprungen; Einstieg 1239931 Bytes). `npm run quality:change -- --base feature/fundament`: „No introduced issues in 52 changed files“.
- 2026-12-09, Review: resolved. Alle Kriterien selbst geprüft: Keine Abfrage `dialog:modal` mehr in `src/renderer` (nur die CSS in `App.vue`; alle neun Aufrufe von vorher sind weg); kein `addEventListener('keydown' | 'keyup' | 'keypress')` an Fenster oder Dokument außerhalb von `use-window-key.ts`, die Regel ist nicht gelockert (eigener Block für `use-window-key.ts` mit denselben übrigen Regeln, nur ohne die neue); jedes `<dialog>` steht in `ModalDialog.vue`, darauf bauen `WorkflowDialog.vue` und die acht übrigen, `answered` nur noch in der Basis. Gezielte Tests grün (overlay-stack, use-window-key, ModalDialog, overlays, fenster-tasten, unterdrueckungen: 37). Gegenprobe nachgestellt: Ohne die Abfrage des Stapels in `useWindowKey` scheitern genau die drei Fälle mit dem Dialog oben. E2E-Lauf des Koordinators (fake, 103 bestanden, 6 übersprungen) mit dem Fall aus app-rahmen/34. Der Eintrag in `eslint-suppressions.json` fiel nur durch den Umzug von `popup-menu.ts` weg; der gestrichene Test in `workspace-view.test.ts` prüfte die entfallenen Parameter, das Verhalten prüft jetzt `use-window-key.test.ts`.
  - Hinweis, kein Mangel eines Kriteriums: Die nachgeladene Dateisuche öffnet eine kurze Lücke. Zwischen Strg+P (`dialogs.searchOpen` ist wahr) und dem Aufbau von `FileSearch` liegt nichts im Stapel; Tasten in dieser Zeit (Esc, N und / im Board, Tasten der Canvas, Esc der Leseansicht) erreichen die Ansicht. Vorher fragten `ReadingView`, `CanvasView` und `WorkflowBoard` `dialogs.searchOpen` und hielten sie an. Beim ersten Öffnen und lokal geladen wohl nur Millisekunden; abhelfen ließe sich mit einem Vorladen nach dem ersten Bild oder einer Anmeldung der Suche schon an `dialogs.searchOpen`. Ebenso fragen `FeatureRows.vue` (56, 133) und `EpicRow.vue` noch `dialog[open]` ab, für den Fokus nach dem Schließen, nicht für Tasten; ein Fall für den Stapel bei Gelegenheit.
