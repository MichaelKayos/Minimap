# Komponententests mit Vue Test Utils und happy-dom; Logik in TypeScript

Vitest hat zwei Projekte (`vitest.config.ts`): `node` für Hauptprozess, Preload, gemeinsamen Code und Testhilfen, `dom` für die Oberfläche in happy-dom mit `@vitejs/plugin-vue`. Komponenten werden mit Vue Test Utils über `mountWithApp()` (`tests/unit/mount.ts`) gemountet: Pinia, Sprache (`setLanguage`, ADR 0005) und eine typisierte Fake-API, die `createFakeApi()` (`tests/unit/fake-api.ts`) aus dem Vertrag ableitet wie die Preload. Im Projekt `dom` ersetzt ein Plugin jeden Import von `app/api` durch diese Fake-API; jeder Test bekommt eine frische. Für den Hauptprozess gibt es `tests/unit/fake-window.ts` (BrowserWindow und WebContents), für Daten `tests/unit/builders.ts`.

**Regel: Vue ist Darstellung.** Entscheidungen, Regeln und Zustandsübergänge stehen in reinem TypeScript (Module neben der Komponente oder Pinia-Stores) und werden dort in Vitest geprüft. Die Komponente bindet Werte und ruft Funktionen auf. Wo eine Bedingung im Template oder in `<script setup>` steht, wird sie herausgezogen, bevor ein Komponententest sie prüft. Komponententests prüfen nur, was nur die Komponente weiß: Verdrahtung mit der API, Ereignisse, Fokus, Rollen und Texte im DOM. E2E bleibt für das, was ein echtes Fenster braucht (Smoke-Satz, Ticket 56).

Komponententests heißen `Foo.test.ts` und liegen neben `Foo.vue`. Gestubbt werden, was happy-dom nicht kann oder was eigene Tests hat: xterm (`TerminalPane`), Vue Flow (`CanvasView`), Shiki und der Arbeits-Thread der Vorschau (`preview/renderer`), Teleport.

**Warum happy-dom:** Im Spike (Ticket 40) liefen `AskDialog.vue` (`<dialog>` mit `showModal()`, Esc als `cancel`) und `FilePreview.vue` (Editor, Speichern, An- und Abmelden) ohne Änderung an den Komponenten. jsdom kennt `showModal()` nicht. Renderer-Tests in Chrome (`docs/electron-testing.md`) wären näher am Fenster, kosten aber einen Browser je Lauf. Grenzen von happy-dom 21: `:modal` trifft nie zu, `showModal()` setzt den Fokus nicht auf `autofocus`, und `autofocus` fehlt als Eigenschaft (`tests/unit/setup-dom.ts` ergänzt sie, sonst setzt Vue `:autofocus="false"` als Attribut). `selectionStart` und `setSelectionRange` funktionieren. Fokus nach dem Öffnen eines Dialogs und Layout (Größen, Scrollen) bleiben deshalb E2E.

Das Projekt `dom` läuft mit `pool: 'vmThreads'`: happy-dom entsteht einmal je Worker statt je Datei, jede Datei bleibt in ihrem eigenen VM-Kontext. Mit `forks` kostete das Anlegen der Umgebung 75 % der Laufzeit (62,7 s für 180 Dateien), mit `vmThreads` laufen sie in 16–20 s.

Die Pakete sind exakt gepinnt. `@vue/test-utils` zieht über `js-beautify` alte `glob`/`minimatch` mit Sicherheitsmeldungen; ein `overrides`-Eintrag hebt sie auf die Versionen, die der Rest des Projekts schon nutzt.

Grundlage: `.scratch/codebase-quality/research/tests/e2e-zu-unit-2026-12-08.md` und Ticket 40; entschieden am 8. Dezember 2026.
