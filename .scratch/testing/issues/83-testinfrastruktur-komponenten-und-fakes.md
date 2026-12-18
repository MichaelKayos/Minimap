---
stage: verify
---

# 83: Testinfrastruktur für Komponententests und Fakes

**Früher:** `codebase-quality/40`

**What to build:** Vitest kann Vue-Komponenten mit einer typisierten Fake-API mounten und Hauptprozess-Module mit einem gefakten Fenster prüfen, damit E2E-Fälle in Unit-Tests umziehen können (Tickets 86–55).

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [x] Spike zuerst: Ein `<dialog>` mit `showModal()`, `autofocus` und Esc (etwa `AskDialog.vue` oder `StopQuestionDialog.vue`) und `FilePreview.vue` (Worker und `CanvasView` gestubbt) sind in happy-dom gemountet. Ergebnis unter `## Comments`: was happy-dom kann (`:modal`, Fokus, `selectionStart`), was nicht, und ob stattdessen `jsdom` oder Renderer-Tests in Chrome (`docs/electron-testing.md`) gewählt werden.
- [x] `@vue/test-utils` und die gewählte DOM-Umgebung sind exakt gepinnte devDependencies; `npm audit` und `npm ls --depth=0` sind sauber; kein neuer Eintrag in `allowScripts` ohne Begründung.
- [x] `vitest.config.ts` teilt in `projects` `node` (main, preload, shared, tests) und `dom` (renderer), mit `@vitejs/plugin-vue` und `define: { __MINIMAP_E2E__: 'false' }`; Ausschluss der Worktrees und `tests/skipped-reporter.ts` gelten in beiden. Die bestehenden Tests laufen unverändert grün (Tests mit `vi.stubGlobal('document', …)` wie `terminal-font.test.ts` geprüft).
- [x] `tests/unit/fake-api.ts`: `createFakeApi(overrides?)` liefert ein typisiertes `MinimapApi`, abgeleitet aus `src/shared/contract` wie `apiOf` in `src/preload/contract.ts`: Anfragen und Nachrichten sind `vi.fn()`, Ereignisse lassen sich mit `emit('<bereich>.<ereignis>', wert)` auslösen; die Sonderfälle der Preload (`bySession`, `onLeaveRequested`, `pathOfFile`, `host`, `language`) sind dabei. Ein Alias oder Setup ersetzt `src/renderer/src/app/api.ts` im Projekt `dom`; `stores/workflow.test.ts` nutzt ihn statt seines eigenen Proxys.
- [x] `tests/unit/mount.ts`: `mountWithApp(Komponente, { props, api, language, pinia })` setzt Pinia, die Sprache (`setLanguage`; ADR 0005: kein i18n-Plugin) und die Fake-API und gibt `{ wrapper, api }` zurück; Teleport und Transition sind gestubbt.
- [x] `tests/unit/fake-window.ts`: Fake für `BrowserWindow` und `WebContents` auf `EventEmitter`-Basis (`focus`, `close`, `isDestroyed`, `getNormalBounds`, `send`) für Tests im Hauptprozess.
- [x] `tests/unit/builders.ts`: Builder für Session, Ticket, Feature und Workflow-Stand; die lokalen Kopien in den Store-Tests sind darauf umgestellt, soweit sie dasselbe bauen.
- [x] `tests/unit/` ist in einer tsconfig; ESLint (`boundaries`) und fallow melden für die neuen Dateien und Pakete nichts (sonst `ignoreDependencies` mit Begründung).
- [x] Eine ADR in `docs/adr/` hält die Wahl fest: DOM-Umgebung, Komponententests als `Foo.test.ts` neben `Foo.vue`, was gestubbt wird (xterm, `@xyflow/vue`, shiki und Worker), und dass Logik weiter bevorzugt in `.ts` gezogen wird.
- [x] Je ein Beispieltest für eine Komponente und für ein Main-Modul mit `fake-window` liegt im Repo.
- [x] Laufzeit von `npm test` vorher und nachher notiert; `npm run check` grün.

## Comments

Aus der Erkundung `../research/tests/e2e-zu-unit-2026-12-08.md` (Abschnitt „Fehlende Testinfrastruktur“). 53 der 153 E2E-Fälle hängen an Komponententests.

Bezug zu Ticket quality/23: Dessen Regel verlangt für Vue-Komponenten Tests mit Vue Test Utils; Komponenten-Tickets aus 17 (Nummern 18–39) brauchen dieses Ticket ebenso. Ticket quality/21 hält Templates bis dahin mit `vue/server-renderer` und `render.testutil.ts` fest (ohne neue Pakete); nach diesem Ticket wird der Helfer auf `mountWithApp()` umgestellt. Ticket quality/19 misst Coverage nur für `.ts`.

**Umsetzung (2026-12-08):**

Spike: `AskDialog.test.ts` und `FilePreview.test.ts` (Worker über `vi.mock('../preview/renderer')`, `CanvasView`/`MarkdownView` gestubbt) laufen in happy-dom 21 ohne Änderung an den Komponenten. happy-dom kann: `showModal()`/`close()` mit `open`, das `cancel`-Ereignis, `focus()`, `selectionStart`/`setSelectionRange`. Es kann nicht: `:modal` (trifft nie zu), Fokus auf `autofocus` beim Öffnen eines Dialogs, `autofocus` als Eigenschaft (ohne sie setzte Vue `:autofocus="false"` als leeres Attribut; `tests/unit/setup-dom.ts` ergänzt die Eigenschaft). jsdom fällt weg, weil es `showModal()` nicht kennt; Renderer-Tests in Chrome sind nicht nötig. Festgehalten in `docs/adr/0010-komponententests-mit-happy-dom.md`, mit der Regel „Vue ist Darstellung, Logik in TypeScript“.

Pakete: `@vue/test-utils` 2.6.0 und `happy-dom` 21.0.4, exakt gepinnt, kein `allowScripts`. `@vue/test-utils` zieht über `js-beautify` alte `glob`/`minimatch` (zwei mittlere Meldungen in `npm audit`); `overrides.js-beautify` hebt sie auf `glob` 14.0.8 und `minimatch` 11.0.10, die das Projekt schon nutzt. Danach `npm audit` 0 Meldungen, `js-beautify` formatiert weiter.

Fake-API: Statt eines Alias ersetzt ein kleines Vite-Plugin in `vitest.config.ts` jeden Import, der auf `src/renderer/src/app/api.ts` auflöst (auch `./api` in `app/shortcut.ts`). `tests/unit/api-module.ts` reicht über einen Proxy an die Fake-API des laufenden Tests weiter, damit Stores, die `api` beim Import festhalten, die frische Fake-API jedes Tests sehen. `vi.mock('../app/api', …)` in bestehenden Tests wirkt weiter. `terminals.test.ts` und `terminals.sessions.test.ts` nutzen noch ihren eigenen Mock (Umstellung offen, kein Kriterium).

tsconfig: `tests/unit/**` in `tsconfig.web.json`, `fake-window.ts` und `builders.ts` in `tsconfig.node.json`.

Beispiele: Komponente `AskDialog.test.ts`, `FilePreview.test.ts`; Hauptprozess mit `fake-window` `src/main/leave.test.ts` und `attention-window.test.ts`, umgestellt `window-title.test.ts`. Builder in `stores/workflow.test.ts`, `terminals.test.ts`, `terminals.sessions.test.ts`.

fallow: für `tests/unit/` keine Meldung (`createFakeApi` aufgeteilt). Bleibt: `resolveId` in `vitest.config.ts` genau auf CRAP 30.0 (geschätzte Coverage, Konfiguration wird nicht getestet).

Laufzeit `npm test`: vorher 39,5 s (unter Last durch parallel laufende Agenten), nachher 28,7 s Vitest-Dauer im `npm run check` ohne andere Agenten; beide Messungen nicht unter gleicher Last. Die Umgebung happy-dom kostet laut Vitest 77 % der gemessenen Zeit (60 Dateien); `pool: 'vmThreads'` oder `isolate: false` wären der nächste Hebel, nicht umgesetzt. `npm run check` grün (Exit 0).

**Nachtrag (2026-12-08):** Nach den Komponententests der Tickets 86–58 dauerte `npm test` 78 s (180 Dateien im Projekt `dom`, Umgebung 64 %). Das Projekt `dom` läuft jetzt mit `pool: 'vmThreads'`: `dom` allein 62,7 s mit `forks`, 16,3–19,8 s mit `vmThreads`; `npm test` gesamt 31,8 s. Gemessen, während im Hintergrund die E2E-Suite lief, beide Varianten unter derselben Last. Alle 3190 Tests grün.
