# 20: Reste des Umbaus

**What to build:** Was der Architektur-Plan für Phase 2 verspricht, gilt ohne Ausnahme: ein Weg zur CLI, ein Ort für die Formate von Claude Code, Grenzen, die echte Ordner prüfen. Befunde A3, A4, A5, A16, T19, B12. Kein Umzug von Ordnern, das ist Phase 3.

1. **`ClaudeCli` einmal bauen** (A4): in `app/compose.ts`, dann in die Abhängigkeiten von `resume`, `stop`, `sessions/activity`, `claude-check`, `new-session` geben. Aufrufer nutzen die Typen aus `ports/*`. Der Alias `Platform` aus `adapters/platform` entfällt.
2. **Formate von Claude Code in `ClaudeData`** (A3): Lesen von `~/.claude/jobs/<id>/state.json` und der Einstellungen zieht nach `adapters/claude-data/`. Die festen Modell-Namen stehen an einer Stelle.
3. **Grenzen für echte Ordner** (A5): ESLint-Regeln für das, was es gibt: Oberfläche und Preload importieren nichts aus `src/main`. `shared/` und `ports/` importieren weder `electron` noch `node-pty` noch `node:*`. `ipcMain` nur in `app/` und `ipc/`. Die Regeln für `src/main/features/*` bekommen einen Satz in der Konfiguration: gelten ab Phase 3. `tests/lint/grenzen.test.ts` prüft echte Pfade.
4. **Weiterleitungen und Doppeltes** (A16): `main/messages.ts`, `failed.ts`, `performance.ts` entfallen, die Importe zeigen aufs Ziel. `isFolder`, die Zeile für den Exit-Code aus einem Signal und `PARALLEL_READS` gibt es je einmal. Tote Exporte weg (`WindowScope.disown`, `messagesLanguage`).
5. **Oberfläche** (T19): `NewSessionState.phase` entfällt. Die Schritt-Zeile wird an einer Stelle formatiert. „Anhängen gescheitert“ hat eine Quelle statt drei. `TerminalPane.vue` nutzt durchgehend `api.host`.
6. **Mess-Skripte** (B12): `scripts/measure-terminal.mjs` und `diagnose-terminal-colors.mjs` nutzen die Suche nach `claude` und die Umgebung aus der App, statt beides nachzubauen.

**Blocked by:** 19

**Status:** ready-for-agent

- [ ] Suche: `claudeCli(` wird nur in `app/compose.ts` aufgerufen. Kein Import des Alias `Platform` mehr
- [ ] Suche: kein Lesen unter `.claude` außerhalb von `adapters/claude-data/`
- [ ] `tests/lint/grenzen.test.ts` scheitert bei einem echten Verstoß je Regel (mit Beispiel-Datei im Test)
- [ ] Die drei Weiterleitungs-Dateien gibt es nicht mehr
- [ ] `eslint-suppressions.json` ist kleiner als vorher, Zahl vorher und nachher unter „Comments“
- [ ] `node scripts/measure-terminal.mjs` läuft und findet `claude.exe` und `claude.cmd`
- [ ] `npm run check` grün, E2E grün. Kein Verhalten geändert

## Comments

