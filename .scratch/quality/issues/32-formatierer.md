---
stage: verify
---

# 32: Ein Formatierer für das ganze Repo

**Früher:** `codebase-quality/71`

**What to build:** Ein Formatierer für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert; `npm run format` und eine Prüfung in `npm run check`.

**Type:** task

**Blocked by:** testing/27

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 0.0b. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: „Entscheidungen“, entschieden am 9. Dezember 2026. **Was:** Ein Formatierer (Vorschlag: oxfmt; passt er nicht, Prettier) für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert, bevor die übrigen Pakete der Welle 0 beginnen. Ein Befehl `npm run format`; `npm run check` prüft die Formatierung. Der Commit kommt in `.git-blame-ignore-revs`.

## Abnahmekriterien

- [x] Ein Commit enthält nur die Formatierung; `npm run check` ist davor und danach grün.
- [x] `.git-blame-ignore-revs` nennt ihn; CLAUDE.md nennt `npm run format`.
- [x] Eine falsch formatierte Datei lässt `npm run check` scheitern (Probe im Ticket).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
- 2026-12-09, Formatierer eingerichtet (Commit 1 von 3; Formatierung folgt in Commit 2). Kriterien nicht abgehakt, Status unverändert.
  - **Werkzeug:** oxfmt 0.82.0, exakt gepinnt (Dev-Abhängigkeit, `tests/lint/abhaengigkeiten-exakt` bleibt erfüllt). Gleiches Oxc-Projekt wie oxlint, ein Binary ohne Plugins. Aus Doku, `--help` und dem Konfigurationsschema belegt: `.vue`, TS, JS/MJS/CJS, JSON/JSONC und CSS werden formatiert, `--check` prüft ohne Schreiben und nennt die Zahl der Dateien, die Optionen sind die von Prettier. Probelauf über das ganze Repo war stabil (zweiter Lauf ohne Änderung, Commit 2). Deshalb kein Prettier.
  - **Optionen** (`.oxfmtrc.json`, nach der Messung des heutigen Codes in `src/**/*.ts`: ohne Semikolons, ca. 23 400 einfache gegen 370 doppelte Anführungszeichen, Einrückung 2 Leerzeichen, nie Tabs): `semi: false`, `singleQuote: true`, `trailingComma: "none"`, `printWidth: 120`. Zeilenlänge: heute 854 Zeilen über 120, 297 über 140; Probeläufe (Dateien mit Änderungen in `src`, `tests`, `scripts`): Breite 100 = 1001, 120 = 836, 140 = 734, 160 = 704; die Zahl fällt ab 120 kaum noch, 120 ist die übliche Grenze. Nicht gesetzt (Vorgabe passt): `tabWidth: 2`, `arrowParens: "always"`, `endOfLine: "lf"`, `htmlWhitespaceSensitivity: "css"` (Vue-Templates bleiben im Rendering gleich).
  - **Umfang:** `npm run format` und `format:check` rufen `oxfmt` mit `src tests scripts` und den Wurzeldateien `*.{js,mjs,ts,json,jsonc}`. Ausnahmen in `ignorePatterns` der `.oxfmtrc.json` (oxfmt kennt keine eigene Ignore-Datei, liest daneben `.gitignore`): `.scratch/`, `docs/`, `.claude/`, `.github/`, `.impeccable/`, `.minimap/`, Markdown, `**/fixtures/`, `**/__snapshots__/`, `package.json`, `package-lock.json`, `eslint-suppressions.json` (von ESLint geschrieben), `out*/`, `dist*/`, `build/`, `coverage/`, `scripts/claude-statusline/`, `src/renderer/src/assets/`.
  - **Lint-Regeln:** `eslint.config.js` und `.oxlintrc.json` enthalten keine Formatierungsregeln (kein `indent`, `quotes`, `semi`, `max-len`, kein `@stylistic`, keine `vue/html-*`-Regeln), also ist keine abzuschalten.
  - **`npm run check`** ruft `npm run format:check` nach `npm ls` auf; in `.github/workflows/checks.yml` läuft derselbe Schritt vor `typecheck`. CLAUDE.md nennt `npm run format`.
  - **Eine Vorarbeit von Hand (Commit 1):** In `tests/e2e/support/harness.mjs` stand je ein `oxlint-disable-next-line no-empty-pattern` über `minimapApp: [async ({}, use) => {`. Der Formatierer bricht die Zeile um, die Anweisung hätte dann die falsche Zeile getroffen (`npm run lint` rot). Die zwei Kommentare stehen jetzt innerhalb der Liste direkt über `async ({}, …)`; 
  - **Zweite Vorarbeit von Hand (Commit 1):** `tests/lint/feste-texte.test.ts` sucht feste Texte zeilenweise und nimmt Zeilen mit einem Log-Aufruf aus. In `src/main/ipc/routes/terminal.ts` (`attachNow`) stand `log.error('Session anhängen', new Error(…))` über mehrere Zeilen; der Formatierer stellte `'Session anhängen'` auf eine eigene Zeile, der Test schlug an. Der Fehler wird jetzt vorher in `const reason = new Error(…)` gebaut und mit `log.error('Session anhängen', reason)` einzeilig übergeben (gleiches Verhalten). Sonst ändert Commit 1 keinen Code.
- 2026-12-09, Formatierung und Blame-Datei (Commit 2 und 3). Kriterien nicht abgehakt, Status unverändert; der volle `npm run check` und `npm test` laufen auf dem Entwicklungsrechner nicht (7 GB) und bleiben beim Koordinator am Ende der Welle.
  - **Commit 2** (`ff364354572fea3397f5fb61ea1b2eb622e1844f`, nur das Ergebnis von `npm run format`): 835 Dateien geändert (654 `.ts`, 130 `.vue`, 45 `.mjs`, je 1 `.cjs`/`.js`, 3 `.json`, 1 `.jsonc`), +21 489/−7 369 Zeilen; 1235 Dateien im Umfang. Zweiter Lauf ohne Änderung (stabil). Keine `__snapshots__` und keine Fixtures betroffen (ausgenommen); Inline-Snapshots gibt es im Repo nicht.
  - **Verhalten unverändert, Stichprobe und Maschinenprüfung:** (1) Alle 831 geänderten `.ts`/`.mjs`/`.cjs`/`.js`/`.vue`-Skripte vor und nach der Formatierung mit `ts.transpileModule` (ohne Kommentare) übersetzt und ohne Klammern, Kommas, Semikolons, Leerraum und Anführungszeichenart verglichen: gleich (nur `tests/e2e/support/host.d.ts`, reine Typdatei, lässt sich so nicht vergleichen; der Diff ist dort Zeilenumbruch). Damit sind Template-Literale inhaltlich unverändert. (2) Den `<template>` aller 130 `.vue`-Dateien ohne Leerraum verglichen: gleich, bis auf eine Klammer um einen `??`-Ausdruck in `TemplateSplitButton.vue`. Dass sich Leerraum zwischen Inline-Elementen ändert, hält `htmlWhitespaceSensitivity: "css"` ab; die Renderer-Tests laufen grün (unten). (3) Im Diff gelesen: Umbrüche von Aufrufen, Objekten und Attributlisten, Klammern um `??` in `?:`, abschließende Kommas weg.
  - **Prüfungen** (Rechner mit 7 GB, nur gezielt): vor Commit 2 (Stand Commit 1, nicht formatiert) `npm run typecheck` Exit 0, `npm run lint` Exit 0; nach Commit 2 `npm run typecheck` Exit 0, `npm run lint` Exit 0, `npm run format:check` „All matched files use the correct format“ (1235 Dateien). `npx vitest run tests/unit/shared tests/unit/renderer tests/lint --maxWorkers=2`: 349 Dateien, 3 790 Tests grün; `npx vitest run tests/unit/main tests/unit/preload --maxWorkers=2`: 134 Dateien, 1 525 Tests grün (15 übersprungen wie zuvor). Nicht gelaufen: `npm run check`, `npm test`, `npm run quality`, E2E.
  - **Probe zum dritten Kriterium:** In `src/shared/terminal.ts` als erste Zeile `const   schlecht   =   "falsch"  ;` eingefügt, dann `npm run format:check`: Exit 1, Ausgabe
    ```
    Checking formatting...

    src/shared/terminal.ts (0ms)

    Format issues found in above 1 files. Run without `--check` to fix.
    ```
    Änderung zurückgenommen, `format:check` danach wieder Exit 0. Da `npm run check` den Schritt `format:check` aufruft, scheitert `check` an einer solchen Datei (den Lauf von `check` selbst habe ich wegen des Speichers nicht gestartet).
  - **Blame-Probe:** `.git-blame-ignore-revs` nennt Commit 2. Zeile `return attachTerminal(` in `src/main/ipc/routes/terminal.ts` (neu umbrochen): `git blame` zeigt `ff3643545`, `git blame --ignore-revs-file .git-blame-ignore-revs` zeigt `5a89f74fc` (den früheren, inhaltlichen Commit). GitHub liest die Datei von selbst; lokal einmal `git config blame.ignoreRevsFile .git-blame-ignore-revs` setzen (nicht gesetzt, Konfiguration bleibt unberührt).
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
  Zu Kriterium 1 „davor grün“: CI „Prüfungen“ auf d5c4dc6f (vor der Formatierung) war grün, https://github.com/MichaelKayos/Minimap/actions/runs/48407345541.
