# 02: oxlint neben ESLint einführen

**What to build:** oxlint läuft als schneller erster Durchlauf vor ESLint; `eslint-plugin-oxlint` schaltet in ESLint die Regeln ab, die oxlint schon prüft.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `oxlint` und `eslint-plugin-oxlint` sind als `devDependencies` exakt gepinnt (ohne `^`) installiert; kein neuer Eintrag in `allowScripts` ohne Begründung.
- [ ] `.oxlintrc.json` liegt im Repo-Root und deckt `src/`, `tests/` und `scripts/` ab.
- [ ] `npm run lint` führt erst oxlint, dann ESLint aus; ein Befund von oxlint bricht den Lauf ab.
- [ ] `eslint.config.js` nutzt `eslint-plugin-oxlint`, sodass jede Regel nur in einem der beiden Werkzeuge läuft; Vue-Templates, `boundaries` und typbasierte Regeln bleiben in ESLint.
- [ ] Die Unterdrückung von `no-misleading-character-class` in `src/main/rename/prompt-screen.ts` ist zu oxlint mitgezogen (oder bleibt in `eslint-suppressions.json`, falls ESLint die Regel behält).
- [ ] `npm run check` läuft lokal grün; CI (`checks.yml`) läuft über den bestehenden Schritt `npm run lint` unter Windows und macOS grün.

## Comments

Entscheidungen dazu stehen in `../spec.md` („Ziel“, „Umfang“, „Grenzen“).
