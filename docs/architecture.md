# Architektur im Überblick

Stand: 9. Dezember 2026 (Branch feature/fundament, nach codebase-quality/71). Beschreibt den Ist-Zustand, nicht das Zielbild. Gründe: [ADR 0015](adr/0015-hauptprozess-als-duenne-schicht.md) (dünner Hauptprozess, Ports), [ADR 0014](adr/0014-ausgaben-und-ereignisse-als-schemas.md) (Vertrag als Schemas), [ADR 0010](adr/0010-komponententests-mit-happy-dom.md) (Logik neben der Komponente). Rezepte für häufige Änderungen: [docs/howto/](howto/README.md). Begriffe: [GLOSSARY.md](../GLOSSARY.md), Abschnitt „Für Entwickler“.

Kein Umzug in Ordner `features`: Die Ordner bleiben, wie sie sind (Entscheidung in `.scratch/technik/issues/135-entscheidung-ordnerumzug-features.md`).

## Schichten und Ordner

Drei Prozesse: Hauptprozess (Node und Electron), Preload, Oberfläche (Vue 3 und Pinia). `src/shared` läuft in beiden und ohne Electron. Die Spalte „Darf importieren“ nennt die Zonen aus `.fallowrc.jsonc`.

**Hauptprozess** (`src/main/`)

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/main/index.ts` | Einstieg: `compose(hostParts(), hostShell)` | alles (Zone app) |
| `src/main/app/` | Zusammenbau `src/main/app/compose.ts` (Teile `AppParts`: Plattform, Dateien, Wächter, CLI, PTY, App-Daten, Fenster, Menüs, Aufzeichnung; importiert keinen Adapter, technik/168; gibt ein `Disposable` zurück), echte Teile `src/main/app/host-parts.ts` (`hostParts(platform)`, der E2E-Einstieg ersetzt die Plattform), Lebenszyklus von Fenster und Beenden. Was der Zusammenbau anmeldet, geht über `own()` in die eine Liste `src/main/app/lifecycle.ts`; Abbau und Schritte beim Beenden entstehen daraus (technik/163) | alles |
| `src/main/ports/` | Schnittstellen zu Fremdem oder Langsamem (Dateien, PTY, Claude CLI, Electron …; Fenster `src/main/ports/app-windows.ts`, Menüs `src/main/ports/menu-host.ts`, Aufzeichnung `src/main/ports/diagnostics.ts`, technik/169). Nur Daten, `Uint8Array`, Rückrufe, `Disposable` (einmal definiert in `src/main/ports/disposable.ts`) | shared |
| `src/main/adapters/` | Umsetzung je Port, ein Ordner je Bibliothek, etwa `src/main/adapters/electron/`, `src/main/adapters/node-files/`, `src/main/adapters/node-pty/`, `src/main/adapters/chokidar/` | ports, shared |
| `src/main/ipc/` | `src/main/ipc/router.ts` (prüft Absender und Eingabe), Routen je Bereich des Vertrags in `src/main/ipc/routes/` mit `router.area(bereich, { … })` (ein fehlender Handler scheitert beim Übersetzen), gesammelt in `src/main/ipc/routes/all.ts` | main, ports, shared |
| `src/main/lifecycle/` | `disposeAll` in `src/main/lifecycle/index.ts`: gibt viele frei, das Jüngste zuerst; fängt je Eintrag und protokolliert | wie Funktionen |
| `src/main/page/` | Was der Hauptprozess von einer Seite weiß: `src/main/page/publish.ts` (`publish` an eine Seite, `broadcaster` an alle), `src/main/page/window-scope.ts` (Bereich je Fenster), `src/main/page/window-notice.ts` (Hinweis im Fenster, sonst Dialog des Systems). Keine Funktion: ohne Einstiegsdatei, jede Datei darf importiert werden | wie Funktionen; von den Funktionen nur `diagnostics` und `lifecycle` |
| Funktionen: alle übrigen Ordner, etwa `src/main/sessions/`, `src/main/explorer/`, `src/main/workflow/`, `src/main/sidebar/`, `src/main/menu/`, `src/main/windows/` (auch `src/main/lifecycle/`) | Lesen, Schreiben, Beobachten, Starten über Ports; Zustand als Objekt aus einer Funktion `create…`, die der Zusammenbau aufruft. Jede Funktion hat die Einstiegsdatei `index.ts`: Sie exportiert nur, was andere Ordner brauchen; andere Ordner, auch app, ipc und page, importieren nur sie (codebase-quality/77). Tests dürfen ins Innere | ports, shared, page; Adapter nur als Typ; nichts aus `src/main/ipc/`; andere Funktionen nur nach der Ordnung in `.fallowrc.main.jsonc` (ohne Kreis) |

**Preload und shared**

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/preload/` | `src/preload/index.ts` legt `window.minimap` an: `createApi(transport)` aus `src/shared/contract/client.ts`. Nichts je Kanal | shared |
| `src/shared/contract/` | Der Vertrag: je Bereich eine Datei, gesammelt in `src/shared/contract/index.ts`; Bausteine in `src/shared/contract/define.ts`. `MinimapApi`, `createApi` und die Fake-API entstehen in einer Schleife daraus (technik/172) | nur shared |
| `src/shared/` (übrig) | Typen und Entscheidungen als reine Funktionen; Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`; Befehls-Register `src/shared/commands.ts`, `src/shared/app-menu-commands.ts`, Kürzel `src/shared/menu-keys.ts` | nur shared |

**Oberfläche** (`src/renderer/src/`)

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/renderer/src/main.ts`, `src/renderer/src/App.vue` | Einstieg; niemand importiert die Datei `src/renderer/src/main.ts` (Zone renderer-entry, nur `index.html` lädt sie) | alles der Oberfläche außer dem Einstieg |
| `src/renderer/src/app/` | `src/renderer/src/app/api.ts`: einziger Zugriff auf `window.minimap` | reine Module, shared |
| `src/renderer/src/stores/` | Pinia: Zustand, `api.*`-Aufrufe, die Daten ändern, `follow()` für Ereignisse | app, composables, reine Module, shared; keine Komponente |
| `src/renderer/src/composables/` | `use-…` für Komponenten, etwa `src/renderer/src/composables/use-overlay.ts` | app, stores, reine Module, shared; keine Komponente |
| `src/renderer/src/components/` | `.vue` je Bereich, etwa `src/renderer/src/components/frame/`, `src/renderer/src/components/dialogs/`; `api.*` nur nach Erlaubnisliste | app, stores, composables, reine Module, shared |
| reine Module: `src/renderer/src/shell/`, `src/renderer/src/sessions/`, `src/renderer/src/explorer/`, `src/renderer/src/preview/`, `src/renderer/src/search/`, `src/renderer/src/canvas/`, `src/renderer/src/terminal/`, `src/renderer/src/start/`, `src/renderer/src/workflow/` | TypeScript ohne `vue`, `pinia` und Store: Entscheidungen der Oberfläche | app, composables, shared |

## Was wohin gehört

- **Entscheidung** (was geschieht, welcher Wert, welcher Text): reine Funktion in `src/shared`. Zeit kommt als Parameter; kein Dateisystem, kein Node, kein Electron.
- **Zugang zu einer Session** (wer anhängen, fortsetzen, beenden, umbenennen darf, wer worauf wartet): `nextAccess` in `src/shared/sessions/session-access.ts` mit dem Lebenszyklus der Terminals im Zustand, Fälle in `fixtures/session-access/cases.json`; ausgeführt vom Objekt aus `createTerminals` (`src/main/terminal/terminals.ts`), das der Zusammenbau einmal baut (sessions/48). Regeln: `src/main/sessions/CLAUDE.md`.
- **Zugang zum System**: Port in `src/main/ports/`, Adapter in `src/main/adapters/`, eingesetzt im Zusammenbau. Den Wächter (`FileWatcher`) gibt es einmal, als `AppParts.watcher` (technik/167). Electron steht nur in `src/main/adapters/electron/` und `src/main/app/`: Fenster über `WindowHost`, Menüs über `MenuHost`, Bildschirme und Sprachen über `AppShell` (technik/169).
- **Kontextmenü**: Einträge als Daten (`PopupEntry` in `src/main/ports/menu-host.ts`, etwa `entryMenuItems` in `src/main/explorer/entry-menu.ts`); `MenuHost.popup(page, einträge)` gibt die Kennung der Wahl, was sie tut, entscheidet die Funktion.
- **Etwas beobachten und den Stand schicken**: `follow` (mit dem Wächter) oder `poll` (mit Nachsehen) aus `src/shared/util/follow.ts`, keine eigene Schleife; Rezept [Neues beobachtetes Ding](howto/beobachtetes-ding.md). Kein Zustand auf Modulebene im Hauptprozess außerhalb der Adapter: kein `let`, kein `new Map`/`new Set`, kein Setter (`provide…`, `init…`). Was sich ein Teil merkt, steht in einer Fabrikfunktion (`createX`), die `compose` einmal aufruft und über `AppParts` oder Parameter weiterreicht (Muster `createTerminals`, `createLeave`, `createQuit`, `createBoard`); so teilen zwei Aufrufe von `compose` nichts.
- **Textdatei der Umgebung ändern oder anlegen**: ein Aufruf `files.update(environment, entry, change, { expect?, create? })` (Port `src/main/ports/environment-files.ts`, technik/166): lesen, gegen den Stand der Oberfläche prüfen (`expect`), rechnen, schreiben; bei einer Änderung von außen mit dem neuen Stand von vorn. `writeText` ruft nur der Adapter. Für Tickets ist der Helfer `writeTicket` in `src/main/workflow/write-ticket.ts`; die Schreiber im Board machen aus dem Ergebnis mit `writeOutcome` (`src/main/workflow/write-queue.ts`) ihr Ergebnis im Vertrag. `serially` dort nur für die Vergabe von Nummern.
- **Verkehr zwischen Oberfläche und Hauptprozess**: nur über den Vertrag: `request` (Ergebnis), `message` (ohne Warten), `event` (vom Hauptprozess). Wann Anfrage, wann Nachricht: Kommentar oben in `src/shared/contract/define.ts`.
- **Text der Oberfläche**: im Katalog, deutsch und englisch ([ADR 0005](adr/0005-eigener-katalog-statt-vue-i18n.md)). Logs bleiben deutsch.
- **Ändern aus der Oberfläche**: im Store. Komponenten rufen nur Einträge, die der Vertrag als lesend markiert (`reads: true`, technik/172), dazu vorläufig `componentApiTemporary` in `eslint.config.js`; Ereignisse (`on…`) und `api.host` immer.
- **Aussehen (CSS)**: Was mehrere Ansichten teilen, steht im Design-System unter `src/renderer/src/styles/` (`src/renderer/src/styles.css` sammelt die Module, `main.ts` lädt es zuerst; jedes Modul sagt oben, was es enthält). In einer `.vue` steht nur, was diese Komponente allein betrifft, als `<style scoped>`. Teilen sich nur die Teile einer Ansicht Regeln, liegen sie in einer `.css` neben ihnen, die die Elternkomponente importiert (etwa `src/renderer/src/components/workflow/ticket-sections.css`); so laden sie weiter erst mit der Ansicht. Allgemeine Namen (`.field`, `.hint`) stehen global nur unter einer Klasse des Rahmens (`.form-dialog .field`), Grundregeln für Elemente in `:where()`. Feste Farben und Schriften nur in `src/renderer/src/styles/tokens.css` (`tests/lint/gestaltung.test.ts`). Prüfen und aufräumen: Skill `design-system-audit`.
- **Logik einer Komponente**: in ein reines Modul oder eine `.ts` neben der Komponente, nicht in die `.vue`.
- **Tasten am Fenster**: `useWindowKey` aus `src/renderer/src/composables/use-window-key.ts`. Overlays melden sich im Stapel an (`src/renderer/src/stores/overlays.ts`); `src/renderer/src/components/dialogs/ModalDialog.vue` tut das selbst.
- **Gemerkter Zustand der Oberfläche**: über `api.*` in die App-Daten, nie `localStorage`.

## Richtung → Werkzeug

Jede Regel hat genau ein Werkzeug (codebase-quality/75). **fallow** (`boundaries` in `.fallowrc.jsonc`) besitzt die Richtungen zwischen den Zonen: wer welche Datei importiert. Die Unit-Tests unter `tests/unit/` liegen in Spiegelzonen (`test-main`, `test-shared` …) und erben die Richtungen ihres Ordners. **ESLint** (`eslint.config.js`) besitzt die Listen erlaubter Module und Aufrufe: `allowedModules` (Modul → erlaubte Globs, für `no-restricted-imports` und `import()`) und `allowedCalls` (für `no-restricted-syntax`); daraus entsteht je Ort ein Block. Eine Richtung im Hauptprozess bleibt bei ESLint, weil ihre Ratsche in `eslint-suppressions.json` je Datei zählt, was eine Zone nicht kann: Adapter nur als Typ. Die Ordner des Hauptprozesses untereinander prüft ein zweiter Lauf von fallow mit `.fallowrc.main.jsonc` (erbt alles von `.fallowrc.jsonc`, nur die Zonen sind andere): je Funktion eine Zone mit der Einstiegsdatei (`publicFiles`) und eine feste Ordnung ohne Kreis. Eigene Datei, weil `publicFiles` sonst auch die Spiegelzonen der Unit-Tests träfe; dort haben Tests keine Zone.

| Regel | Werkzeug | Test |
|---|---|---|
| shared importiert nichts aus main, preload, Oberfläche | fallow | `tests/lint/richtungen.test.ts` |
| ports nur shared; adapters nur ports und shared | fallow | `tests/lint/richtungen.test.ts` |
| Nur app und ipc importieren aus `src/main/ipc/`; nur der Einstieg kennt app | fallow | `tests/lint/richtungen.test.ts` |
| Preload und Oberfläche importieren nichts aus `src/main/` | fallow | `tests/lint/richtungen.test.ts` |
| Schichten der Oberfläche: Store und Composable ohne Komponente, reines Modul ohne Store und Komponente, API-Zugang ohne Store, niemand importiert den Einstieg | fallow | `tests/lint/richtungen.test.ts` |
| `src/` importiert nichts aus `tests/`; Unit-Tests wie ihr Ordner | fallow | `tests/lint/richtungen.test.ts` |
| Funktionen importieren Adapter nur als Typ | ESLint (`allowedModules.adapters`), Ratsche | `tests/lint/grenzen.test.ts`, `tests/lint/unterdrueckungen.test.ts` |
| Funktionen im Hauptprozess nur über ihre Einstiegsdatei `index.ts`; Ordner ohne Kreis; ein neuer Ordner braucht eine Zone | fallow (`.fallowrc.main.jsonc`) | `tests/lint/ordner-des-hauptprozesses.test.ts` |
| Board und Einrichtung importieren nichts aus dem Explorer | fallow (`.fallowrc.main.jsonc`) | `tests/lint/ordner-des-hauptprozesses.test.ts` |
| `electron` nur in `src/main/app/`, `src/main/adapters/electron/` und `src/preload/`; einzige Ausnahme der PTY-Helfer unter Windows (technik/169) | ESLint (`allowedModules.electron`), Ratsche | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| Node-Module nicht in shared, ports und Oberfläche; `node:fs`, `node:child_process` nur in adapters und app; Board und Einrichtung nur über den Port `environmentFiles` | ESLint (`node`, `fs`, `childProcess`) | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| `node-pty`, `chokidar`, Agent SDK, Claude-Dateien, Plattform-Objekt nur in ihrem Adapter bzw. im Zusammenbau | ESLint (`allowedModules`) | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| Den chokidar-Adapter importiert nur der Zusammenbau, Typen alle | ESLint (`allowedModules.fileWatcher`) | `tests/lint/grenzen.test.ts` |
| Reine Module der Oberfläche ohne `vue`, `pinia` | ESLint (`allowedModules.vue`) | `tests/lint/schichten-der-oberflaeche.test.ts` |
| `ipcMain`, `app.getPath` und Verwandte nur im Zusammenbau (und ipc bzw. der Hülle der App) | ESLint (`allowedCalls`) | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| `process.platform` nur in der Auswahl der Plattform | ESLint (`no-restricted-properties`) | `tests/lint/grenzen.test.ts` |
| Komponente ändert nichts am Backend | ESLint (`allowedCalls.componentApi`, liest `reads` aus dem Vertrag) | `tests/lint/komponenten-ohne-schreiben.test.ts` |
| Jede Anfrage und Nachricht hat einen Handler | Typprüfung (`router.area`) | `tests/unit/main/ipc/routes/coverage.test.ts` (jeder Bereich in `routeAll`) |
| Oberfläche ohne Host-APIs, `localStorage`, eigenes `keydown` am Fenster, `target="_blank"` | ESLint | `tests/lint/grenzen.test.ts`, `tests/lint/speicher-der-oberflaeche.test.ts`, `tests/lint/fenster-tasten.test.ts` |
| E2E-Fälle greifen nur über den Treiber in den Hauptprozess | ESLint | – |
| Tests der Oberfläche ersetzen `app/api` nicht mit `vi.mock` | ESLint (`allowedCalls.fakeApiMock`) | `tests/lint/fake-api-ohne-mock.test.ts` |
| Kein Zustand auf Modulebene im Hauptprozess (`let`, `new Map`, `new Set`), kein `provide…`/`init…`; Adapter ausgenommen | ESLint (`allowedCalls.moduleState`, `allowedCalls.moduleSetter`) | `tests/lint/kein-zustand-auf-modulebene.test.ts`; zwei Aufrufe von `compose` teilen nichts: `tests/unit/main/app/compose.test.ts` |
| Text der Oberfläche aus dem Katalog | Test | `tests/lint/feste-texte.test.ts` |
| Fixtures unter `fixtures/`, Unit-Tests unter `tests/unit/` | Test | `tests/lint/fixtures-ort.test.ts`, `tests/lint/unterdrueckungen.test.ts` |
| Toter Code, Import-Zyklen | fallow, blockiert | – |
| Budget des Einstiegs | `npm run budget` nach `npm run build` | `tests/unit/scripts/entry-budget.test.ts` |

`npm run quality` (`scripts/quality/quality.mjs`) blockiert bei totem Code, Zyklen und Grenzen (beide Läufe); Duplikate, Komplexität und CRAP berichtet es nur (bis codebase-quality/06). `npm run quality:change` blockiert jeden neuen Befund gegenüber der Basis und danach jeden Befund des Laufs mit `.fallowrc.main.jsonc`.

Vor dem Verschieben einer Datei: `eslint-suppressions.json` zählt je Datei; ein Umzug einer Datei mit Ausnahme bricht die Ratsche. Die Lint-Tests nennen keine echten Dateien unter `src/` (codebase-quality/74).

## Fehler und Ergebnisse

Das Muster (Paket 2.12, technik/173): Ein Ergebnis trägt den Wert (Aktionen: `{ ok: true, … }`) oder einen `reason` aus einer geschlossenen Menge von Zeichenketten (Ports: `Refused<R>`; Aktionen an Sessions: `{ ok: false, failure }`), nie einen freien Text. Eine Ausnahme ist nur für das, was nicht vorkommen darf (`Failed` bis zu `ipcError`). Neue Stellen folgen dem Muster, vorhandene bei Berührung; die alten `*Result`-Formen (siehe unten) werden nicht auf einen Schlag umgebaut.

Gespeicherte und fremde Dateien (Einstellungen, Fensterzustand, zuletzt geöffnete Umgebungen, Auswahl für neue Sessions) liest man mit Valibot-Schemas statt mit Casts: ungültige Teile fallen auf Vorgabewerte (`orUndefined` in `src/shared/util/lenient.ts` für „ungültig gilt als nicht gesetzt“), nie auf einen Absturz. „Ist ein Objekt“ beantwortet nur `isRecord` in `src/shared/util/as-object.ts` (`asObject` macht daraus ein leeres Objekt).

- Ports liefern Gründe statt Ausnahmen: `Refused<R>` mit `reason` aus `FileReason` (Liste in `src/shared/file-problem.ts`, Bedeutung an `src/main/ports/environment-files.ts`), etwa `ReadTextResult = TextVersion | Refused<…>`. Prüfen mit `'reason' in result`. Beim Schreiben im Board übersetzt nur `writeOutcome` aus `FileReason` (`changed`, `exists`, `refused`, sonst `failed` mit `FileProblem`); daneben Canvas (`src/main/explorer/canvas-file.ts`) und Editor (`saveProblemText`, Meldung als Text).
- Über den Vertrag geht ein Dateifehler als Daten, `{ kind: 'failed', reason, entry }` (`FileProblem`, Schema `fileProblemFields` in `src/shared/contract/values.ts`), nie als Text wie `"locked: <pfad>"` und nie als Meldung des Systems. Die Oberfläche übersetzt ihn an einer Stelle: `fileProblemText` in `src/shared/file-problem.ts`, in der Oberfläche `fileProblemMessage` (`src/renderer/src/shell/readable-error.ts`). Seit technik/164.
- Aktionen an Sessions liefern `{ ok: true, … }` oder `{ ok: false, failure }` mit `Failure` aus `src/shared/failure.ts` (`kind: FailureKind`, `message`).
- Wirft ein Handler, macht `src/main/ipc/router.ts` daraus mit `ipcError` einen markierten Fehler; die Oberfläche liest ihn mit `remoteFailure`. Ein `Failed` trägt seine Art, alles andere wird `unexpected`; diesen protokolliert der Router. Die Oberfläche zeigt für `unexpected` einen allgemeinen Satz und den rohen Text nur unter „Details“ (`readableError`). Wer aus einem Fehler ein `Failure` braucht, nimmt `failureFrom` (in der Oberfläche `readableFailure`): Es behält die Art.
- Daneben gibt es weitere `*Result`-Typen mit eigener Form (Review `docs/review/foundation-review-2.md`, Abschnitt 7).

## Tests

- Unit-Tests: `tests/unit/` spiegelt `src/` (`tests/unit/main/`, `tests/unit/renderer/src/`, `tests/unit/shared/`). Vier Vitest-Projekte in `vitest.config.ts`: node, lint (Regeltests unter `tests/lint/`), dom (happy-dom, Fake-API statt `src/renderer/src/app/api.ts`), ssr (Dateien `*.ssr.test.ts`).
- Hilfen: `tests/unit/mount.ts` (`mountWithApp`), `tests/unit/fake-api.ts` (Antworten mit `answer(eintrag, fn)`, gegen den Vertrag geprüft), `tests/support/route-harness.ts` (Routen auf dem echten Router), `tests/unit/builders.ts`, `tests/unit/fake-window.ts`; Ersatzteile für Ports in `tests/fakes/`; Konformitätssuiten in `tests/files/`, `tests/file-watcher/`, `tests/pty/`. Ein Ersatz besteht dieselbe Suite wie der Adapter, für die Methoden, die er anbietet (`memoryFiles`: `tests/unit/main/adapters/node-files/conformance.fake.test.ts`).
- Sprachneutrale Fixtures für eine zweite Implementierung: `fixtures/`, ein Ordner je Bereich. Daten des E2E-Beispielprojekts: `tests/e2e/fixtures/`.
- Was der Hauptprozess schickt (Ergebnisse, Ereignisse), prüft `checkOutgoing` (`src/main/page/outgoing.ts`) je nach Build: In Vitest wirft eine Abweichung, im Entwicklungs- und E2E-Build steht sie im Protokoll, und im E2E-Lauf lässt sie die Stufe scheitern; im ausgelieferten Build wird nicht geprüft (technik/171).
- E2E unter `tests/e2e/`, siehe [electron-testing.md](electron-testing.md). PTY-Suite (`*.pty.test.ts`) mit `vitest.pty.config.ts`.
