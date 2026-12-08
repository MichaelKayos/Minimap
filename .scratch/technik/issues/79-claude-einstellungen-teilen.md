# 79: Einstellungen von Claude: Dateien sammeln und rein auswerten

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

- [ ] Fixtures: Einstellungsdateien als JSON → erwartete Standardwerte; der Test liest sie.
- [ ] Test für eine `.git`-Datei mit `gitdir:` und Zeilenende direkt dahinter: beide früheren Aufrufer liefern dasselbe.
- [ ] Die reine Funktion liegt unter `src/shared` und importiert keinen Node-Kern.
- [ ] `npm run check` grün.

## Comments
