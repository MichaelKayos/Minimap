# 09: oxlint neben ESLint einführen

**Früher:** `codebase-quality/02`

**What to build:** oxlint läuft als schneller erster Durchlauf vor ESLint; `eslint-plugin-oxlint` schaltet in ESLint die Regeln ab, die oxlint schon prüft.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] `oxlint` und `eslint-plugin-oxlint` sind als `devDependencies` exakt gepinnt (ohne `^`) installiert; kein neuer Eintrag in `allowScripts` ohne Begründung.
- [x] `.oxlintrc.json` liegt im Repo-Root und deckt `src/`, `tests/` und `scripts/` ab.
- [x] `npm run lint` führt erst oxlint, dann ESLint aus; ein Befund von oxlint bricht den Lauf ab.
- [x] `eslint.config.js` nutzt `eslint-plugin-oxlint`, sodass jede Regel nur in einem der beiden Werkzeuge läuft; Vue-Templates, `boundaries` und typbasierte Regeln bleiben in ESLint.
- [x] Die Unterdrückung von `no-misleading-character-class` in `src/main/rename/prompt-screen.ts` ist zu oxlint mitgezogen (oder bleibt in `eslint-suppressions.json`, falls ESLint die Regel behält).
- [x] `npm run check` läuft lokal grün; CI (`checks.yml`) läuft über den bestehenden Schritt `npm run lint` unter Windows und macOS grün.

## Comments

Entscheidungen dazu stehen in `../spec.md` („Ziel“, „Umfang“, „Grenzen“).

### Umsetzung

- `.oxlintrc.json` enthält genau die Regeln, die ESLint vorher aktiv hatte und die oxlint ohne Typinformation kennt (95 Regeln, gleiche Optionen), alle Kategorien sonst aus; so prüft oxlint nichts Neues. Abgeglichen über `eslint --print-config` für eine `.ts`-, eine `.vue`- und eine Testdatei vorher und nachher: Jede vorher aktive Regel ist entweder in ESLint unverändert aktiv oder in oxlint aktiv.
- In ESLint bleiben: `boundaries/dependencies`, `no-restricted-imports`/`-properties`/`-syntax` (Ausnahmen je Ordner), `no-unused-vars` mit den `^_`-Mustern, `no-unused-expressions`, `no-array-constructor`, die Vue-Template-Regeln und die Regeln, die typescript-eslint für TS-Dateien abschaltet (`no-undef` & Co., gelten nur für `.vue`/`.js`). Typbasierte Regeln gibt es in der Konfiguration nicht.
- Kleine Ausweitung: `no-var`, `prefer-const`, `prefer-rest-params`, `prefer-spread` galten in ESLint nur für TS-Dateien; oxlint prüft sie auch in `.vue`/`.js`. Ohne Befunde.
- `eslint-suppressions.json` ist leer (`{}`); die Unterdrückung steht jetzt als `oxlint-disable-next-line` mit Begründung in `prompt-screen.ts`. Die vorhandenen `eslint-disable`/`eslint-enable` für `no-control-regex` (6 Dateien) heißen jetzt `oxlint-…`, weil ESLint sie sonst als unbenutzt meldet.
- Negativ geprüft: `debugger` in `.ts` und `var`/`debugger` in `.vue` meldet oxlint, `process.platform` in `src/shared` meldet weiter ESLint.
- oxlint selbst: 95 Regeln auf 511 Dateien (alle versionierten `.ts`/`.js`/`.mjs`/`.cjs`/`.vue` außerhalb von `.scratch/`) in rund 0,1 s, mit Start über `npx` rund 4,6 s. Gemessen lokal unter Windows; `typescript/*`- und `vue/*`-Regeln melden nachweislich (`no-explicit-any`, `no-async-in-computed-properties`). Den Regelvergleich gibt es auch für eine `.mjs`- und eine `.cjs`-Datei, ohne Abweichung.
- `npm run check` lokal unter Windows grün (145 Testdateien, 1434 Tests); CI („Prüfungen“) für `3fdae93` unter Windows und macOS grün. macOS nur in CI geprüft, nicht lokal.

### Review (2026-12-07)

Unabhängig geprüft (Subagent, Opus), jedes Kriterium nachgestellt: Pins und Lock-Datei, 512 Dateien mit 95 Regeln (inkl. `.vue`, `.mjs`, `.cjs`), Abbruch bei oxlint-Befund, `print-config` vor/nach für 11 Dateien (keine Regel verloren), Vue-Templates und `boundaries` weiter in ESLint, jede `oxlint-disable`/`-enable`-Anweisung wirksam, `npm run check` und CI grün.

- Befund: `no-useless-assignment` lief in beiden Werkzeugen. oxlint führt die Regel als „nursery“, und `buildFromOxlintConfigFile` lässt solche Regeln ohne `withNursery` in ESLint an. Behoben mit `{ withNursery: true }` in `eslint.config.js`; danach meldet nur noch oxlint die Regel, `print-config` für `.ts`, `.vue`, Test, `.mjs` und `.cjs` zeigt keine Regel mehr in beiden und keine verlorene.
- Die Zahl der Dateien ist seit Ticket 10 512 (dazu kam `scripts/quality.mjs`).

