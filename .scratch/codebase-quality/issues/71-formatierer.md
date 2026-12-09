# 71: Ein Formatierer für das ganze Repo

**What to build:** Ein Formatierer für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert; `npm run format` und eine Prüfung in `npm run check`.

**Type:** task

**Blocked by:** technik/159

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.0b. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: „Entscheidungen“, entschieden am 9. Dezember 2026. **Was:** Ein Formatierer (Vorschlag: oxfmt; passt er nicht, Prettier) für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert, bevor die übrigen Pakete der Welle 0 beginnen. Ein Befehl `npm run format`; `npm run check` prüft die Formatierung. Der Commit kommt in `.git-blame-ignore-revs`.

## Abnahmekriterien

- [ ] Ein Commit enthält nur die Formatierung; `npm run check` ist davor und danach grün.
- [ ] `.git-blame-ignore-revs` nennt ihn; CLAUDE.md nennt `npm run format`.
- [ ] Eine falsch formatierte Datei lässt `npm run check` scheitern (Probe im Ticket).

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
