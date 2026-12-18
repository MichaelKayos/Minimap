---
stage: verify
---
# 100: Besitz in der Oberfläche über Vues Scope

**Früher:** `technik/179`

**What to build:** Besitz in der Oberfläche über Vues Scope.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 4.8, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.8; Review 6, 8.2; Effect-Bewertung, Vorschlag C. **Was:** `useDomEvent(target, type, fn)` und `useInterval` melden sich über `onScopeDispose` ab, wie heute `use-window-key.ts` und `use-overlay.ts`. Die Lint-Regel für Tasten am Fenster gilt für jeden Zuhörer an `window` und `document` (heute 18 Stellen). Stores, die dem Hauptprozess folgen, melden sich in einer Liste an und laufen in einem `effectScope`, den `App` bzw. `EnvironmentView` beim Abbau stoppen. Keine eigene Besitzklasse in der Oberfläche. `stores/sidebar.ts` gibt seinen Zuhörer frei, `stores/drawer.ts` hält kein Element.

## Abnahmekriterien

- [x] Kein `addEventListener` an `window` oder `document` und kein `setInterval` in Stores und Composables außerhalb der Helfer (Lint).
- [x] Jede Anmeldung an ein Ereignis des Hauptprozesses liegt in einem Vue-Scope; ein Test stoppt den Scope und prüft, dass kein Zuhörer übrig ist.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, umgesetzt auf `pol/technik-179` (Paket 4.8). Nicht abgehakt, Prüfung durch Review.

  **Vor dem Bau gezählt** (auf `d151bc1f`): Stores, die dem Hauptprozess folgen, mit `follow()`: `settings`, `startup`, `sessions`, `terminals`, `dialogs`, `session-menu`, `entry-menu`, `deleting`, `new-session`, `editing`, `explorer`, `workflow-board` (`useWorkflowStore`) melden sich an Ereignissen an (12); dazu `layout-memory` (lädt und beobachtet die Anordnung), `sidebar` (Fensterbreite, rief `settings.follow()`) und `backlog-sections` (rief nur `settings.follow()`). `settings.follow()` riefen `editing`, `workflow-board`, `sidebar` und `backlog-sections` (dieses aus `FeatureList.vue`), `explorer.follow()` rief `FileExplorer.vue`, `startup.follow()` `App.vue`, die übrigen 11 `EnvironmentView.vue`. Ohne `follow()`: `git-branch` und `git-checkout` zählen ihre Nutzer und lassen mit dem letzten los (`EnvironmentStatusBar.vue`, `FolderSwitcher.vue` in `onBeforeUnmount`); unverändert.

  **Änderung:**
  - `composables/use-dom-event.ts`: `useDomEvent('window' | 'document', type, fn, options)` (Ziel als Name, damit das Rendern ohne DOM nichts anfasst; Tasten ausgeschlossen im Typ, die gehen über `useWindowKey`) und `useInterval(tick, ms, when?)`; beide melden sich über `onScopeDispose` ab, in einer Komponente melden sie sich beim Einhängen an.
  - `composables/use-followers.ts`: `useFollowers(liste)` lässt die Stores in einem `effectScope` folgen, der am Scope des Aufrufers hängt (beim Einhängen; endet mit `App` bzw. `EnvironmentView`). `followOnce(start)` ist das `follow()` eines Stores: einmal je Scope, `start` gibt die Abmeldungen zurück, mit dem Scope fallen sie und der Schalter; danach folgt der Store einem neuen Besitzer wieder. Keine Besitzklasse.
  - Listen: `App.vue` `[startup, settings]` (Einstellungen für das ganze Fenster, auch Titelzeile und Startseite); `EnvironmentView.vue` ersetzt die 11 `follow()`-Aufrufe durch eine Liste mit 12 Stores (neu `explorer`, bisher aus `FileExplorer.vue`). Die verschachtelten `settings.follow()` in `editing`, `workflow-board`, `sidebar` fallen weg, `backlog-sections.follow()` und der Aufruf in `FeatureList.vue` auch: Sonst hinge das Folgen der Einstellungen am Scope dessen, der zuerst ruft.
  - `stores/sidebar.ts` meldet seinen Zuhörer an `resize` über `useDomEvent` im Scope des Besitzers an und gibt ihn frei. `stores/drawer.ts` hält kein Element mehr: Die Titelzeile meldet mit `handleFocus` an, was den Knopf fokussiert (wie `handleToggle`).
  - Zuhörer an `window`/`document` auf die Helfer umgestellt: `TitleBar.vue` (4), `ContextMenu.vue` (3), `CanvasView.vue` (2), `use-popup-menu.ts`, `use-view-history.ts`; `setInterval` in `use-now.ts` (eine Uhr für alle, der letzte Nutzer hält sie an) und `StartSteps.vue` über `useInterval`.
  - Lint: Die Zeile `windowKey` in `allowedCalls` heißt `windowEvents` und gilt für jeden Zuhörer an `window`, `document`, `globalThis`, `self` (Tasten auch ohne Objekt) und für `setInterval` in der ganzen Oberfläche; erlaubt in `use-window-key.ts` und `use-dom-event.ts`. Ein Zuhörer mit `once: true` gibt sich selbst frei und ist ausgenommen (`FeatureRows.vue`: wartet nach dem Abbau der Liste auf das Schließen eines Dialogs).

  **Abweichungen:** (Ausnahme `EnvironmentView.vue` beim Merge von `feature/fundament` gestrichen, siehe unten.) `TerminalPane.vue`/`StartTerminal.vue` brauchen keine Ausnahme (Zuhörer an Elementen). Nicht in einer Liste: `App.vue` meldet `app.onNotice` und `app.onQuitQuestion` ohne Abmeldung an (lebt so lange wie das Fenster), `main.ts` `followLanguage` und `reportUncaught`; Komponenten mit eigenen Anmeldungen (`CanvasView`, `FilePreview`, `FileSearch`, `ProjectSetup`, `StartPage`, Terminal) melden sich weiter in `onBeforeUnmount` ab. `eslint.config.js` 466 → 471 Zeilen (Export `domEventFile`, zwei Selektoren, Kommentar).

  **Zahlen:** `window`/`document.addEventListener` in `src/renderer/src`: 18 Treffer (17 Aufrufe und ein Kommentar) → 5 (2 in `use-window-key.ts`, 2 Ausnahme `EnvironmentView.vue`, 1 einmalig in `FeatureRows.vue`); `setInterval`: 2 → 1 (in `useInterval`). `follow()`-Aufrufe in `EnvironmentView.vue`: 11 → 0 (eine Liste).

  **Kriterien:**
  - Kein Zuhörer an `window`/`document` und kein `setInterval` außerhalb der Helfer: erfüllt in der ganzen Oberfläche (nach dem Merge ohne Ausnahme; einmalige Zuhörer mit `once: true` ausgenommen). Beleg: `tests/lint/fenster-tasten.test.ts` (12 Fälle), `npm run lint` grün.
  - Jede Anmeldung eines Stores an ein Ereignis des Hauptprozesses liegt in einem Vue-Scope; Tests stoppen ihn und prüfen, dass kein Zuhörer übrig ist: `tests/unit/renderer/src/composables/use-followers.test.ts` (alle 14 Stores der beiden Listen, auch `resize` am Fenster; danach erneut folgen), `EnvironmentView.test.ts` („gibt beim Abbau jeden Zuhörer frei“, alle Ereignisse des Vertrags auf 0), `explorer.test.ts`, `deleting.test.ts`, `sidebar.test.ts`; Helfer in `use-dom-event.test.ts`.

  **Geprüft:** `npm run typecheck`, `npm run lint`, Unit-Tests `tests/unit/renderer` (node, dom, ssr: 277 Dateien, 2913 Tests grün), Lint-Tests `fenster-tasten`, `grenzen`, `luecken-der-regeln`, `speicher-der-oberflaeche`, `npm run build`, `npm run budget`, `npm run quality:change -- --base feature/fundament` (ohne neuen Befund). **Nicht geprüft:** `npm run check`, E2E (nicht erlaubt bzw. nicht verlangt).
- 2026-12-10, `feature/fundament` (mit app-rahmen/49) in `pol/technik-179` gemergt. Konflikte in `docs/architecture.md`, `eslint.config.js`, `eslint.config.d.ts`, `EnvironmentView.vue`, `use-view-history.ts`, `stores/dialogs.ts`, `stores/new-session.ts` gelöst: `followCommands(…)` steht in `dialogs` und `new-session` als Abmeldung in der Liste von `followOnce` (statt `api.search.onRequested`, `api.newSession.onRequested`/`onDialogRequested`). In `EnvironmentView.vue` laufen `dragend` und `drop` über `useDomEvent`; die Lint-Ausnahme für die Datei ist gestrichen. `followCommands` (Seitenleiste, „Gehe zu“, früher `stopCommands`/`stopGo`) und `onWindowNotice` (früher `stopNotices`) liegen als ein Eintrag (`followOnce`) in der Liste `useFollowers` und enden mit dem Scope der Ansicht. In `eslint.config.js` beide Seiten zusammengeführt, ohne neuen Block: 490 Zeilen (`feature/fundament`: 485). Zahlen danach: `window`/`document.addEventListener` 3 (2 in `use-window-key.ts`, 1 einmalig in `FeatureRows.vue`). Geprüft: `npm run typecheck`, `npm run lint`, Lint-Tests `fenster-tasten` und `grenzen`, `tests/unit/renderer` (279 Dateien, 2920 Tests grün), `npm run build`, `npm run quality:change -- --base feature/fundament` (keine neuen Befunde). `app.onNotice`/`app.onQuitQuestion` in `App.vue` bleiben nach Rückmeldung, wie sie sind.
- 2026-12-10, Review Welle 4: `useDomEvent` meldete sich nie an, wenn der Aufruf aus einem `onMounted` kam (so startet `useFollowers` die Stores, etwa den Zuhörer für `resize` in `stores/sidebar.ts`): Ein neues `onMounted` einer schon eingehängten Komponente läuft nicht mehr. Behoben (`instance.isMounted` → sofort), Test in `use-dom-event.test.ts` (ohne den Fix rot). Heute 2 Zuhörer an window/document, beide in `use-window-key.ts`; `FeatureRows.vue` wartet seit app-rahmen/52 über den Stapel.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). Kriterium 2 nicht ganz: `App.vue` (`app.onNotice`, `onQuitQuestion`) und `use-i18n.ts` (`onLanguageChanged`) melden sich ohne Scope an (Entscheidung Koordinator: leben so lange wie das Fenster). Bleibt in der Spalte; offen für das Gespräch nach Welle 5.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: `App.vue` (`app.onNotice`, `app.onQuitQuestion`) und `use-i18n.ts` (`app.onLanguageChanged`) melden sich über `useFollowers` an, wie die Stores. Das Ticket bleibt in seiner Spalte; Kriterium 2 bleibt unverändert. Im Plan Politur als Paket 6.17 (Welle 6).
- 2026-12-10, Paket 6.17 umgesetzt auf `pol/technik-179`. Nicht abgehakt, Prüfung durch Review.

  **Änderung:** `App.vue` meldet `app.onNotice` und `app.onQuitQuestion` als ein Eintrag (`followOnce`) in der Liste von `useFollowers` an (neben `startup` und `settings`); sie enden mit dem Scope von `App`. `followLanguage` in `use-i18n.ts` meldet `app.onLanguageChanged` ebenso über `useFollowers` an, in einem eigenen `effectScope(true)`, den das Fenster besitzt (der Aufruf in `main.ts` liegt außerhalb jeder Komponente); die Funktion gibt den Scope zurück (`stop()`). Keine Abmeldung von Hand mehr, Verhalten gleich (Sprache sofort beim Start, Nachfrage nach „Neu laden“ unverändert).

  **Abweichung:** `followLanguage` zog dafür aus `use-i18n.ts` in `composables/use-follow-language.ts` (Test gespiegelt in `use-follow-language.test.ts`); `use-i18n.ts` bleibt in der Zone `renderer-language` (nur `shared`), `.fallowrc.jsonc` unverändert. `main.ts` importiert von dort.

  **Kriterium 2:** erfüllt. Belege: `tests/unit/renderer/src/App.test.ts` („gibt beim Abbau die Zuhörer für Hinweise und die Rückfrage beim Beenden frei“: je 1 → 0 nach `unmount`), `tests/unit/renderer/src/composables/use-follow-language.test.ts` („meldet den Zuhörer ab, wenn sein Scope endet“: 1 → 0).

  **Geprüft:** `npx vitest run --project dom` für `App.test.ts`, `use-i18n.test.ts`, `use-follow-language.test.ts`, `use-followers.test.ts` grün; `npm run lint` (0 Fehler, Warnungen unverändert, keine berührte Datei über der Grenze), `npm run quality:change -- --base feature/fundament` ohne Befund, `tests/lint/richtungen.test.ts` grün. `npm run typecheck` zeigt nur bestehende Fehler in `tests/unit/scripts/health-ceiling.test.ts` und `max-lines-ceiling.test.ts`, keinen in den berührten Dateien. **Nicht geprüft:** `npm run check`, E2E.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterium 2 belegt durch Paket 6.17 (`App.vue` und `followLanguage` über `useFollowers`, Tests in `App.test.ts` und `use-follow-language.test.ts`). Alle Kriterien abgehakt, in die Prüfspalte.
