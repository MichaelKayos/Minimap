---
stage: verify
---
# 45: Einstellungen von Claude: Dateien sammeln und rein auswerten

**Früher:** `technik/79`

**What to build:** `adapters/claude-data/settings.ts` wird geteilt: `collectSettingsFiles()` liest, eine reine Funktion `claudeDefaults(files, variables, chosenModel)` in `src/shared` wertet aus. Die doppelte Suche nach dem Git-Ordner entfällt.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D3. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `interface SettingsFile { scope: 'managed' | 'local' | 'project' | 'user'; content: Record<string, unknown> }`; `claudeDefaults(files: readonly SettingsFile[], variables, chosenModel?): ClaudeDefaults`.
- Heute: Lesen in `settings.ts:46-152` (synchron), Auswerten :153-272; `defaultsFrom` (:244) ruft `settingsFiles` selbst, den reinen Kern gibt es also noch nicht. `homedir()` an :278.
- `repositoryRoot`/`rootAt` (:94-119) doppelt `findGitDir` aus `git/branch.ts:40-60`, und die beiden sind uneins: `^gitdir:\s*(.+)$` (`\s` kann über das Zeilenende laufen) gegen `[ \t]*`. Künftig eine Stelle über `GitFiles`.
- Das Sammeln wird asynchron; `ClaudeData.claudeDefaults` liefert dann ein Promise.

## Dateien

- `src/main/adapters/claude-data/settings.ts` (+ Test)
- `src/main/git/branch.ts`
- `src/main/ports/claude-data.ts` und die Aufrufer von `claudeDefaults`
- neues Modul unter `src/shared`

## Risiken

- Aus synchron wird asynchron: alle Aufrufer von `claudeDefaults` prüfen (Dialog „Neue Session“).

## Abnahmekriterien

- [x] Fixtures: Einstellungsdateien als JSON → erwartete Standardwerte; der Test liest sie.
- [x] Test für eine `.git`-Datei mit `gitdir:` und Zeilenende direkt dahinter: beide früheren Aufrufer liefern dasselbe.
- [x] Die reine Funktion liegt unter `src/shared` und importiert keinen Node-Kern.
- [x] `npm run check` grün.

## Comments

- Umsetzung: `claudeDefaults(files, variables, chosenModel)` mit `SettingsFile`, `Variables` und `variableNames` liegt in `src/shared/claude-settings.ts`; Fixtures in `src/shared/fixtures/claude-settings.json`, gelesen von `src/shared/claude-settings.test.ts`. `adapters/claude-data/settings.ts` sammelt nur noch, asynchron (`collectSettingsFiles`); `defaultsFrom` bleibt als Klebe-Funktion und liefert ein Promise, ebenso `ClaudeData.claudeDefaults`. Einziger Aufrufer ist die Route `new-session.claude-defaults`, die schon `async` war; der Dialog „Neue Session“ ruft über IPC und war schon asynchron.
- Abweichung beim Ort der Git-Suche: Adapter dürfen nichts aus `src/main` außerhalb von ports/shared importieren (ESLint `boundaries`). `GitFiles`, `nodeGitFiles` und die Suche (`locateGit`) liegen darum in `src/main/adapters/node-files/git-files.ts`; `git/branch.ts` nutzt sie und exportiert `GitFiles`/`nodeGitFiles` weiter. Neue Datei außerhalb der Liste.
- Regel für `gitdir:` jetzt überall `^gitdir:[ \t]*(.+?)[ \t\r]*$`. Verhaltensänderungen: Steht nach `gitdir:` gleich das Zeilenende, nimmt `settings.ts` nicht mehr die nächste Zeile als Ziel, sondern den Ordner der `.git`-Datei als Wurzel. `git/branch.ts` schneidet ein `\r` am Zeilenende ab (bisher hätte es zum Pfad gehört); `settings.ts` tat das per `trim()` schon.
- Nebenbei: Ein `.git`, das weder Ordner noch Datei ist, zählt für die Wurzel nicht mehr (bisher `existsSync`). `bypassDisclaimerAccepted` bleibt synchron, wie im Port.
- Der Vergleichstest beider Aufrufer steht in `src/main/git/branch.test.ts` und geht für die Einstellungen über `claudeData(...).claudeDefaults` (Import aus `adapters/claude-data/*` ist außerhalb des Adapters gesperrt).
- `npm run check` grün (2026-12-08).
