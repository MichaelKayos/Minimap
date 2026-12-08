# 40: Testinfrastruktur für Komponententests und Fakes

**What to build:** Vitest kann Vue-Komponenten mit einer typisierten Fake-API mounten und Hauptprozess-Module mit einem gefakten Fenster prüfen, damit E2E-Fälle in Unit-Tests umziehen können (Tickets 43–55).

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Spike zuerst: Ein `<dialog>` mit `showModal()`, `autofocus` und Esc (etwa `AskDialog.vue` oder `StopQuestionDialog.vue`) und `FilePreview.vue` (Worker und `CanvasView` gestubbt) sind in happy-dom gemountet. Ergebnis unter `## Comments`: was happy-dom kann (`:modal`, Fokus, `selectionStart`), was nicht, und ob stattdessen `jsdom` oder Renderer-Tests in Chrome (`docs/electron-testing.md`) gewählt werden.
- [ ] `@vue/test-utils` und die gewählte DOM-Umgebung sind exakt gepinnte devDependencies; `npm audit` und `npm ls --depth=0` sind sauber; kein neuer Eintrag in `allowScripts` ohne Begründung.
- [ ] `vitest.config.ts` teilt in `projects` `node` (main, preload, shared, tests) und `dom` (renderer), mit `@vitejs/plugin-vue` und `define: { __MINIMAP_E2E__: 'false' }`; Ausschluss der Worktrees und `tests/skipped-reporter.ts` gelten in beiden. Die bestehenden Tests laufen unverändert grün (Tests mit `vi.stubGlobal('document', …)` wie `terminal-font.test.ts` geprüft).
- [ ] `tests/unit/fake-api.ts`: `createFakeApi(overrides?)` liefert ein typisiertes `MinimapApi`, abgeleitet aus `src/shared/contract` wie `apiOf` in `src/preload/contract.ts`: Anfragen und Nachrichten sind `vi.fn()`, Ereignisse lassen sich mit `emit('<bereich>.<ereignis>', wert)` auslösen; die Sonderfälle der Preload (`bySession`, `onLeaveRequested`, `pathOfFile`, `host`, `language`) sind dabei. Ein Alias oder Setup ersetzt `src/renderer/src/app/api.ts` im Projekt `dom`; `stores/workflow.test.ts` nutzt ihn statt seines eigenen Proxys.
- [ ] `tests/unit/mount.ts`: `mountWithApp(Komponente, { props, api, language, pinia })` setzt Pinia, die Sprache (`setLanguage`; ADR 0005: kein i18n-Plugin) und die Fake-API und gibt `{ wrapper, api }` zurück; Teleport und Transition sind gestubbt.
- [ ] `tests/unit/fake-window.ts`: Fake für `BrowserWindow` und `WebContents` auf `EventEmitter`-Basis (`focus`, `close`, `isDestroyed`, `getNormalBounds`, `send`) für Tests im Hauptprozess.
- [ ] `tests/unit/builders.ts`: Builder für Session, Ticket, Feature und Workflow-Stand; die lokalen Kopien in den Store-Tests sind darauf umgestellt, soweit sie dasselbe bauen.
- [ ] `tests/unit/` ist in einer tsconfig; ESLint (`boundaries`) und fallow melden für die neuen Dateien und Pakete nichts (sonst `ignoreDependencies` mit Begründung).
- [ ] Eine ADR in `docs/adr/` hält die Wahl fest: DOM-Umgebung, Komponententests als `Foo.test.ts` neben `Foo.vue`, was gestubbt wird (xterm, `@xyflow/vue`, shiki und Worker), und dass Logik weiter bevorzugt in `.ts` gezogen wird.
- [ ] Je ein Beispieltest für eine Komponente und für ein Main-Modul mit `fake-window` liegt im Repo.
- [ ] Laufzeit von `npm test` vorher und nachher notiert; `npm run check` grün.

## Comments

Aus der Erkundung `../research/tests/e2e-zu-unit-2026-12-08.md` (Abschnitt „Fehlende Testinfrastruktur“). 53 der 153 E2E-Fälle hängen an Komponententests.

Bezug zu Ticket 17: Dessen Regel verlangt für Vue-Komponenten Tests mit Vue Test Utils; Komponenten-Tickets aus 17 (Nummern 18–39) brauchen dieses Ticket ebenso. Ticket 15 hält Templates bis dahin mit `vue/server-renderer` und `render.testutil.ts` fest (ohne neue Pakete); nach diesem Ticket wird der Helfer auf `mountWithApp()` umgestellt. Ticket 13 misst Coverage nur für `.ts`.
