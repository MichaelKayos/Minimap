---
stage: verify
---

# 29: Lücken der Import- und Globals-Regeln schließen; Deckel für die Unterdrückungen

**Früher:** `codebase-quality/66`

**What to build:** Die Regeln aus `architecture/18` und `architecture/31` lassen mehrere Schreibweisen durch, und die Liste der Unterdrückungen kann wachsen. Dieses Ticket schließt die Lücken und pinnt die Liste.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.2. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- `no-restricted-imports` besucht weder `import('…')` noch Typ-Importe in Typposition. Ergänzen: `no-restricted-syntax` für `ImportExpression` und `TSImportType` mit denselben Quellen (`electron`, `node:*`, `node-pty`, `chokidar`, Agent SDK).
- `no-restricted-properties` trifft nur ein bloßes `window`. Ersetzen durch `no-restricted-globals` mit `checkGlobalObject`, sodass auch `globalThis.open`, `self.confirm`, `window.navigator.clipboard` und `globalThis.minimap` gemeldet werden. Dazu `alert`, `prompt`, `print` und `window.close`.
- Bloße Modulnamen `fs`, `path`, `child_process` in der Oberfläche verbieten.
- Die Liste der Node-Globals gilt auch für `src/shared/**` (`process`, `Buffer`, `__dirname`).
- Der Selektor für `app.getPath` (`eslint.config.js:205`) trifft nur einen Bezeichner namens `app` und drei Mitglieder; `getAppPath` und ein Alias gehen durch.
- Zwei Tests in `tests/lint/`: `eslint-suppressions.json` hat höchstens die heutigen Schlüssel (14 für `electron`, dazu was „Typbasierte Lint-Regeln“ aufnimmt); unter `src/` und `scripts/` liegt keine `*.test.ts` oder `*.testutil.ts`.
- `app.setAppUserModelId` (`src/main/index.ts:10`) zieht nach `src/main/app/`; ein Eintrag der Liste entfällt.

## Abnahmekriterien

- [x] Je ein Beispiel in `tests/lint/` für jede geschlossene Lücke, auch in einer `.vue`-Datei.
- [x] Der Test für die Unterdrückungen scheitert, wenn ein Schlüssel hinzukommt.
- [x] Der Test für Testdateien scheitert bei einer `*.test.ts` unter `src/`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.2.
- 2026-12-09, umgesetzt. `eslint.config.js`: `no-restricted-syntax` je Ordner in eigenen Blöcken (die Ordner überlappen nicht, weil je Datei nur ein Eintrag gilt) mit Selektoren für `ImportExpression` und `TSImportType` (Quellen `electron`, `node:*` samt bloßem `fs`, `path`, `child_process`, `node-pty`, `chokidar`, Agent SDK; dort erlaubt, wo der statische Import erlaubt ist, also Zusammenbau, Adapter, Preload für `electron`). `no-restricted-properties` für `window.*` ist durch `no-restricted-globals` mit `checkGlobalObject` ersetzt (`open`, `confirm`, `alert`, `prompt`, `print`, `close`, `minimap` außerhalb von `src/renderer/src/app`, die Node-Globals); `navigator.clipboard` bleibt eine Eigenschaftsregel, `window.navigator.clipboard` und `globalThis.navigator.clipboard` trifft ein Selektor. Bloße `fs`, `fs/promises`, `path`, `path/posix`, `path/win32`, `child_process` sind in der Oberfläche verboten. Die Node-Globals gelten auch für `src/shared/**`. Der Selektor für `app.getPath` prüft den Namen des Mitglieds (`getPath`, `getAppPath`, `getVersion`, `isPackaged`), ohne den Namen des Objekts: Alias, `electron.app.…`, `app['…']` und Destrukturieren werden gemeldet. `app.setAppUserModelId` steht jetzt am Anfang von `compose` in `src/main/app/compose.ts`; `src/main/index.ts` importiert `electron` nicht mehr, der Eintrag dafür ist aus `eslint-suppressions.json` entfallen (40 auf 39 Schlüssel). Kein Verstoß in `src` neu gefunden, kein neuer Eintrag.
- Tests: `tests/lint/luecken-der-regeln.test.ts` (je ein Beispiel je Lücke, auch in einer `.vue`-Datei) und `tests/lint/unterdrueckungen.test.ts` (Deckel; keine `*.test.*` oder `*.testutil.*` unter `src/` und `scripts/`). Drei Erwartungen in `tests/lint/grenzen.test.ts` folgen den neuen Regelnamen (`no-restricted-globals` statt `no-restricted-properties` für `window.open`, `window.confirm`, `window.minimap`; Meldung des `app`-Selektors nennt `app.getAppPath`).
- Abweichung vom Entwurf: Der Deckel hält die Schlüssel, wie sie nach `30` stehen (40, nach dem Umzug von `setAppUserModelId` 39), nicht die 14 aus dem Entwurf. Die Zähler je Datei pinnt der Test nicht: Sie mischen seit `30` die Gründe electron, Adapter und `node:fs`. Der Deckel pinnt nur die Schlüssel; ein Zähler, der in einer gelisteten Datei steigt, fällt ihm nicht auf (die Grenze der Ratsche aus `30`).
- Abweichung: Der Test für Testdateien prüft zusätzlich die Endungen `.js`, `.mjs` und `.cjs` (Regex `\.(test|testutil)\.[cm]?[jt]s$`); der Entwurf nannte nur `*.test.ts` und `*.testutil.ts`.
- Nicht erfasst: `require('electron')` und `import x = require(…)`; dynamische Importe mit berechneter Quelle (`import(name)`); Modulnamen in Vue-Vorlagen. Die Regeln für Adapter-Importe aus `30` (relative Pfade) gelten für `import('…')` nicht, nur die Quellen aus dem Entwurf.
- Nicht geprüft: Windows, macOS, CI, E2E, gestartete App. `app.setAppUserModelId` läuft jetzt in `compose` statt davor in `index.ts`, nach `hostParts()` wie vorher und vor dem Rest von `compose`; der Taskleisten-Effekt unter Windows ist nicht geprüft.
- 2026-12-09, Review: Alle Kriterien halten. `tests/lint/` (146 Tests) und `npm run lint` grün auf dem heutigen Stand (nach `28`). Probe: ein zusätzlicher Schlüssel in `eslint-suppressions.json` und `src/main/probe.test.ts` lassen je einen der beiden Tests in `unterdrueckungen.test.ts` scheitern. `npm run check` grün laut Lauf der Welle (14b702b). `setAppUserModelId` läuft weiter nach `hostParts()` und vor jedem Fenster. Nebenwirkung: Die E2E-Einstiege (`tests/e2e/main.ts`, `main-real.ts`) setzen unter Windows jetzt ebenfalls die App-ID; unkritisch. Keine neue Unterdrückung, kein `eslint-disable`.
