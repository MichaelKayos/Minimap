# 66: Lücken der Import- und Globals-Regeln schließen; Deckel für die Unterdrückungen

**What to build:** Die Regeln aus `technik/50` und `technik/65` lassen mehrere Schreibweisen durch, und die Liste der Unterdrückungen kann wachsen. Dieses Ticket schließt die Lücken und pinnt die Liste.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.2. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- `no-restricted-imports` besucht weder `import('…')` noch Typ-Importe in Typposition. Ergänzen: `no-restricted-syntax` für `ImportExpression` und `TSImportType` mit denselben Quellen (`electron`, `node:*`, `node-pty`, `chokidar`, Agent SDK).
- `no-restricted-properties` trifft nur ein bloßes `window`. Ersetzen durch `no-restricted-globals` mit `checkGlobalObject`, sodass auch `globalThis.open`, `self.confirm`, `window.navigator.clipboard` und `globalThis.minimap` gemeldet werden. Dazu `alert`, `prompt`, `print` und `window.close`.
- Bloße Modulnamen `fs`, `path`, `child_process` in der Oberfläche verbieten.
- Die Liste der Node-Globals gilt auch für `src/shared/**` (`process`, `Buffer`, `__dirname`).
- Der Selektor für `app.getPath` (`eslint.config.js:205`) trifft nur einen Bezeichner namens `app` und drei Mitglieder; `getAppPath` und ein Alias gehen durch.
- Zwei Tests in `tests/lint/`: `eslint-suppressions.json` hat höchstens die heutigen Schlüssel (14 für `electron`, dazu was „Typbasierte Lint-Regeln“ aufnimmt); unter `src/` und `scripts/` liegt keine `*.test.ts` oder `*.testutil.ts`.
- `app.setAppUserModelId` (`src/main/index.ts:10`) zieht nach `src/main/app/`; ein Eintrag der Liste entfällt.

## Abnahmekriterien

- [ ] Je ein Beispiel in `tests/lint/` für jede geschlossene Lücke, auch in einer `.vue`-Datei.
- [ ] Der Test für die Unterdrückungen scheitert, wenn ein Schlüssel hinzukommt.
- [ ] Der Test für Testdateien scheitert bei einer `*.test.ts` unter `src/`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.2.
