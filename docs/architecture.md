# Architektur im Überblick

Stand: 9. Dezember 2026 (Branch feature/fundament, nach codebase-quality/71). Beschreibt den Ist-Zustand, nicht das Zielbild. Gründe: [ADR 0015](adr/0015-hauptprozess-als-duenne-schicht.md) (dünner Hauptprozess, Ports), [ADR 0014](adr/0014-ausgaben-und-ereignisse-als-schemas.md) (Vertrag als Schemas), [ADR 0010](adr/0010-komponententests-mit-happy-dom.md) (Logik neben der Komponente). Rezepte für häufige Änderungen: [docs/howto/](howto/README.md). Begriffe: [GLOSSARY.md](../GLOSSARY.md), Abschnitt „Für Entwickler“.

Kein Umzug in Ordner `features`: Die Ordner bleiben, wie sie sind (Entscheidung in `.scratch/technik/issues/135-entscheidung-ordnerumzug-features.md`).

## Schichten und Ordner

Drei Prozesse: Hauptprozess (Node und Electron), Preload, Oberfläche (Vue 3 und Pinia). `src/shared` läuft in beiden und ohne Electron. Die Spalte „Darf importieren“ nennt die Zonen aus `.fallowrc.jsonc`.

**Hauptprozess** (`src/main/`)

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/main/index.ts` | Einstieg: `compose(hostParts(), hostShell)` | alles (Zone app) |
| `src/main/app/` | Zusammenbau `src/main/app/compose.ts` (Teile `AppParts`, gibt ein `Disposable` zurück), echte Teile `src/main/app/host-parts.ts`, Lebenszyklus von Fenster und Beenden | alles |
| `src/main/ports/` | Schnittstellen zu Fremdem oder Langsamem (Dateien, PTY, Claude CLI, Electron …). Nur Daten, `Uint8Array`, Rückrufe, `Disposable` | shared |
| `src/main/adapters/` | Umsetzung je Port, ein Ordner je Bibliothek, etwa `src/main/adapters/electron/`, `src/main/adapters/node-files/`, `src/main/adapters/node-pty/`, `src/main/adapters/chokidar/` | ports, shared |
| `src/main/ipc/` | `src/main/ipc/router.ts` (prüft Absender und Eingabe), Routen je Bereich des Vertrags in `src/main/ipc/routes/`, gesammelt in `src/main/ipc/routes/all.ts` | main, ports, shared |
| `src/main/page/` | Was der Hauptprozess von einer Seite weiß: `src/main/page/publish.ts` (`publish` an eine Seite, `broadcaster` an alle), `src/main/page/window-scope.ts` (Bereich je Fenster) | wie Funktionen |
| Funktionen: alle übrigen Ordner, etwa `src/main/sessions/`, `src/main/explorer/`, `src/main/workflow/`, `src/main/sidebar/`, `src/main/menu/`, `src/main/windows/` | Lesen, Schreiben, Beobachten, Starten über Ports; Zustand als Objekt aus einer Funktion `create…`, die der Zusammenbau aufruft | ports, shared; Adapter nur als Typ; nichts aus `src/main/ipc/` |

**Preload und shared**

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/preload/` | `src/preload/index.ts` legt `window.minimap` an: `createApi(transport)` aus `src/shared/contract/client.ts`. Nichts je Kanal | shared |
| `src/shared/contract/` | Der Vertrag: je Bereich eine Datei, gesammelt in `src/shared/contract/index.ts`; Bausteine in `src/shared/contract/define.ts` | nur shared |
| `src/shared/` (übrig) | Typen und Entscheidungen als reine Funktionen; Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`; Befehls-Register `src/shared/commands.ts`, `src/shared/app-menu-commands.ts`, Kürzel `src/shared/menu-keys.ts` | nur shared |

**Oberfläche** (`src/renderer/src/`)

| Ordner | Was hinein gehört | Darf importieren |
|---|---|---|
| `src/renderer/src/main.ts`, `src/renderer/src/App.vue` | Einstieg; niemand importiert die Datei `src/renderer/src/main.ts` | alles der Oberfläche |
| `src/renderer/src/app/` | `src/renderer/src/app/api.ts`: einziger Zugriff auf `window.minimap` | reine Module, shared |
| `src/renderer/src/stores/` | Pinia: Zustand, `api.*`-Aufrufe, die Daten ändern, `follow()` für Ereignisse | app, reine Module, shared |
| `src/renderer/src/composables/` | `use-…` für Komponenten, etwa `src/renderer/src/composables/use-overlay.ts` | wie reine Module (fallow hat keine eigene Zone) |
| `src/renderer/src/components/` | `.vue` je Bereich, etwa `src/renderer/src/components/frame/`, `src/renderer/src/components/dialogs/`; `api.*` nur nach Erlaubnisliste | alles der Oberfläche |
| reine Module: `src/renderer/src/shell/`, `src/renderer/src/sessions/`, `src/renderer/src/explorer/`, `src/renderer/src/preview/`, `src/renderer/src/search/`, `src/renderer/src/canvas/`, `src/renderer/src/terminal/`, `src/renderer/src/start/`, `src/renderer/src/workflow/` | TypeScript ohne `vue`, `pinia` und Store: Entscheidungen der Oberfläche | app, stores, shared |

## Was wohin gehört

- **Entscheidung** (was geschieht, welcher Wert, welcher Text): reine Funktion in `src/shared`. Zeit kommt als Parameter; kein Dateisystem, kein Node, kein Electron.
- **Zugang zum System**: Port in `src/main/ports/`, Adapter in `src/main/adapters/`, eingesetzt im Zusammenbau. Kein Setter auf Modulebene (`provide…`, `init…`); `let`, `Map` und `Set` auf Modulebene sind gedeckelt.
- **Verkehr zwischen Oberfläche und Hauptprozess**: nur über den Vertrag: `request` (Ergebnis), `message` (ohne Warten), `event` (vom Hauptprozess). Wann Anfrage, wann Nachricht: Kommentar oben in `src/shared/contract/define.ts`.
- **Text der Oberfläche**: im Katalog, deutsch und englisch ([ADR 0005](adr/0005-eigener-katalog-statt-vue-i18n.md)). Logs bleiben deutsch.
- **Ändern aus der Oberfläche**: im Store. Komponenten rufen `api.*` nur aus `componentApiAllowed` in `eslint.config.js`; Ereignisse (`on…`) und `api.host` immer.
- **Logik einer Komponente**: in ein reines Modul oder eine `.ts` neben der Komponente, nicht in die `.vue`.
- **Tasten am Fenster**: `useWindowKey` aus `src/renderer/src/composables/use-window-key.ts`. Overlays melden sich im Stapel an (`src/renderer/src/stores/overlays.ts`); `src/renderer/src/components/dialogs/ModalDialog.vue` tut das selbst.
- **Gemerkter Zustand der Oberfläche**: über `api.*` in die App-Daten, nie `localStorage`.

## Richtung → Werkzeug

Heutiger Stand. Paket 0.4 im Plan `.scratch/technik/specs/politur.md` legt fest, welches Werkzeug welche Richtung besitzt; dann ändert sich diese Tabelle. Heute prüfen fallow (`.fallowrc.jsonc`, `boundaries`) und ESLint (`eslint.config.js`) viele Richtungen doppelt. Die Tests stehen unter `tests/lint/`.

| Regel | fallow | ESLint | Test |
|---|---|---|---|
| shared importiert nichts aus main, preload, Oberfläche | ja | ja | `tests/lint/grenzen.test.ts` |
| shared und ports ohne Node, `electron`, `node-pty` | – | ja | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| ports nur shared; adapters nur ports und shared | ja | ja | `tests/lint/grenzen.test.ts` |
| Nur app und ipc importieren aus `src/main/ipc/` | ja | ja | `tests/lint/grenzen.test.ts` |
| Funktionen importieren Adapter nur als Typ | nein (Zone main darf adapters) | ja, Ratsche `eslint-suppressions.json` | `tests/lint/unterdrueckungen.test.ts` |
| `node:fs`, `node:child_process` nur in adapters und app; Board und Einrichtung nur über den Port `environmentFiles` | – | ja | `tests/lint/grenzen.test.ts` |
| `electron` nur in `src/main/app/` und `src/main/adapters/electron/` | – | ja, Ratsche `eslint-suppressions.json` | `tests/lint/grenzen.test.ts` |
| `node-pty`, `chokidar`, Agent SDK, `process.platform`, `ipcMain` nur in ihrem Adapter | – | ja | `tests/lint/grenzen.test.ts`, `tests/lint/luecken-der-regeln.test.ts` |
| Preload und Oberfläche importieren nichts aus `src/main/` | ja | ja | `tests/lint/grenzen.test.ts` |
| Store importiert keine Komponente | ja | ja | `tests/lint/schichten-der-oberflaeche.test.ts` |
| Reine Module ohne `vue`, `pinia`, Store | nein: fallow zählt canvas, preview, search zu den Komponenten | ja | `tests/lint/schichten-der-oberflaeche.test.ts` |
| `src/` importiert nichts aus `tests/` | – | ja | `tests/lint/schichten-der-oberflaeche.test.ts` |
| Komponente ändert nichts am Backend | – | ja | `tests/lint/komponenten-ohne-schreiben.test.ts` |
| Oberfläche ohne `localStorage`, eigenes `keydown` am Fenster, `target="_blank"` | – | ja | `tests/lint/speicher-der-oberflaeche.test.ts`, `tests/lint/fenster-tasten.test.ts`, `tests/lint/oberflaeche-links.test.ts` |
| Zustand auf Modulebene im Hauptprozess gedeckelt, kein `provide…`/`init…` | – | – | `tests/lint/zustand-auf-modulebene.test.ts` |
| Text der Oberfläche aus dem Katalog | – | – | `tests/lint/feste-texte.test.ts` |
| Fixtures unter `fixtures/`, Unit-Tests unter `tests/unit/` | – | – | `tests/lint/fixtures-ort.test.ts`, `tests/lint/unterdrueckungen.test.ts` |
| E2E-Fälle greifen nur über den Treiber in den Hauptprozess | – | – | `tests/lint/e2e-treiber.test.ts` |
| Toter Code, Import-Zyklen, Budget des Einstiegs | ja, blockiert | – | `tests/lint/einstiegsbudget.test.ts` |

`npm run quality` (`scripts/quality/quality.mjs`) blockiert bei totem Code, Zyklen, Grenzen und dem Budget des Einstiegs; Duplikate, Komplexität und CRAP berichtet es nur (bis codebase-quality/06). `npm run quality:change` blockiert jeden neuen Befund gegenüber der Basis.

Vor dem Verschieben einer Datei: Mehrere Lint-Tests nennen echte Dateien (`real(…)` in `tests/lint/grenzen.test.ts` und `tests/lint/komponenten-ohne-schreiben.test.ts`), und `eslint-suppressions.json` zählt je Datei. Ein Umzug bricht beides.

## Fehler und Ergebnisse

Heutiger Stand; das Muster legt Paket 2.12 fest.

- Ports liefern Gründe statt Ausnahmen: `Refused<R>` mit `reason` aus `FileReason` in `src/main/ports/environment-files.ts`, etwa `ReadTextResult = TextVersion | Refused<…>`. Prüfen mit `'reason' in result`.
- Aktionen an Sessions liefern `{ ok: true, … }` oder `{ ok: false, failure }` mit `Failure` aus `src/shared/failure.ts` (`kind: FailureKind`, `message`).
- Wirft ein Handler, macht `src/main/ipc/router.ts` daraus mit `ipcError` einen markierten Fehler; die Oberfläche liest ihn mit `remoteFailure`. Ein `Failed` trägt seine Art, alles andere wird `unexpected`.
- Daneben gibt es weitere `*Result`-Typen mit eigener Form (Review `docs/review/foundation-review-2.md`, Abschnitt 7).

## Tests

- Unit-Tests: `tests/unit/` spiegelt `src/` (`tests/unit/main/`, `tests/unit/renderer/src/`, `tests/unit/shared/`). Drei Vitest-Projekte in `vitest.config.ts`: node, dom (happy-dom, Fake-API statt `src/renderer/src/app/api.ts`), ssr (Dateien `*.ssr.test.ts`).
- Hilfen: `tests/unit/mount.ts` (`mountWithApp`), `tests/unit/fake-api.ts`, `tests/unit/builders.ts`, `tests/unit/fake-window.ts`; Ersatzteile für Ports in `tests/fakes/`; Konformitätssuiten in `tests/files/`, `tests/file-watcher/`, `tests/pty/`.
- Sprachneutrale Fixtures für eine zweite Implementierung: `fixtures/`, ein Ordner je Bereich. Daten des E2E-Beispielprojekts: `tests/e2e/fixtures/`.
- E2E unter `tests/e2e/`, siehe [electron-testing.md](electron-testing.md). PTY-Suite (`*.pty.test.ts`) mit `vitest.pty.config.ts`.
