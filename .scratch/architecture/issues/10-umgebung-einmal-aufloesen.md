# 10: Umgebung einmal auflösen, dann direkt starten (Arbeitspaket 2.2)

**Früher:** `technik/19`, davor `architektur/15`

**What to build:** Zuerst messen: die Dauer von `zsh -l -i -c true` und die Last der Statusabfrage alle 2 Sekunden auf macOS. Dann liest macOS einmal über die Login-Shell, wo `claude` liegt und welche Variablen gelten. Windows sucht wie heute im `PATH`, zusätzlich nach `claude.cmd`, das eine Installation über npm anlegt (Befund D5). Danach starten beide Systeme das Programm direkt, auch in der PTY. Ist `claude` kein Programm, sondern ein Alias oder eine Funktion, bleibt der heutige Weg über die Shell als Rückfall hinter demselben Interface. „Erneut prüfen“ und jeder App-Start lesen neu. Heute startet jeder `claude`-Aufruf auf macOS eine Login-Shell, fest `zsh`, und die Ausgabe der Startdateien wird mit Marken weggeschnitten (Befund A7 im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 2, Arbeitspaket 2.2.

**Blocked by:** [09](09-claude-cli-als-adapter.md); Entscheidung E-2 (`claude` einmal über die Login-Shell auflösen statt bei jedem Aufruf), festzuhalten als ADR unter `docs/adr/`

**Status:** ready-for-human — Luis: auf einem Mac `time zsh -l -i -c true` mehrmals und die CPU-Last von Minimap mit offener Umgebung messen und in ADR 0007 nachtragen.

- [ ] Entscheidung E-2 ist gefallen und steht als ADR unter `docs/adr/`, mit den Messwerten
- [x] Die Statusabfrage startet auf macOS keinen Shell-Prozess mehr (nur durch Unit-Tests belegt, `darwin.test.ts`; auf keinem Mac gelaufen)
- [x] `afterMarker` und `SHOW_ALL_AFTER_MS` werden nur noch im Rückfall gebraucht
- [x] Unter Windows wird auch `claude.cmd` gefunden und gestartet
- [x] Ein Test deckt den Fall ab, dass `claude` ein Alias oder eine Funktion ist

## Comments

- `needs-info`, bis E-2 entschieden ist. Empfehlung des Plans: ja, nach der Messung, mit Rückfall auf die Shell. Preis: Änderungen an den Startdateien wirken erst nach „Erneut prüfen“ oder einem Neustart. E-2 widerspricht Abschnitt 3 der Spezifikation.
- Die Messung braucht einen Mac. Auf dem Windows-Rechner dieses Branches lässt sie sich nicht machen.
- `claude.cmd` lässt sich nicht ohne Shell starten (`cmd.exe /c` oder `shell: true`); das gehört in den Adapter und in die PTY-Fabrik unter Windows.
- **E-2 entschieden (4. Dezember 2026):** wie empfohlen, mit Rückfall auf die Shell; [ADR 0007](../../../docs/adr/0007-claude-einmal-ueber-die-login-shell-aufloesen.md). Die Messwerte fehlen noch, darum bleibt das erste Kriterium offen und der Status `ready-for-human`: Auf einem Mac `time zsh -l -i -c true` (mehrmals) und die CPU-Last von Minimap mit offener Umgebung messen, vor und nach diesem Commit, und im ADR nachtragen.
- **Umgesetzt (4. Dezember 2026):** `adapters/platform/darwin-runtime.ts` fragt in einem Lauf der Login-Shell `whence -w claude`, `whence -p claude` und alle exportierten Variablen ab (`env -0` gibt es unter macOS nicht) und liest daraus `direct`, `shell` (Alias, Funktion, Builtin …) oder `missing`. `darwin.ts` ist jetzt `createMacPlatform(shell, direct)`: `findClaude` löst neu auf (App-Start und „Erneut prüfen“), `runClaude` und `claudeTerminal` starten bei `direct` das Programm ohne Shell mit diesen Variablen; `shellVariables` liest aus derselben Auflösung. Nur im Rückfall (kein Programm, Auflösung noch nicht fertig oder gescheitert) laufen Aufrufe und Terminal wie bisher über `zsh -l -i -c` mit `afterMarker`; ohne Shell ist der Filter durchlässig, und `SHOW_ALL_AFTER_MS` gibt dort nichts mehr frei.
- **Windows:** `adapters/platform/win32-launch.ts` sucht je Ordner im `PATH` (und `~/.local/bin`) `claude.exe`, dann `claude.cmd`. Eine `claude.cmd` von npm startet die App nicht über `cmd.exe`, sondern liest das Ziel aus der Batch-Datei: `cli.js` mit dem `node.exe` daneben oder aus dem `PATH`, oder eine `.exe` direkt. Eine `claude.cmd`, deren Ziel sich nicht lesen lässt, wird übergangen. Die Meldung „nicht gefunden“ nennt jetzt beide Namen.
- **Geprüft:** `darwin-runtime.test.ts`, `darwin.test.ts` (Statusabfrage ohne Shell, Terminal direkt, Alias und Funktion über die Shell, „Erneut prüfen“, Variablen), `win32-launch.test.ts` (npm-Shim mit Node, `node.exe` daneben, Ziel `.exe`, unlesbare Datei); `npm run typecheck`, `npm run lint` grün; `npm test` 664 bestanden, 7 übersprungen; `npm run test:e2e` 59/59 (mit Ersatz-Plattform). Echt geprüft nur der Fund von `claude.exe` auf diesem Rechner. **Nicht geprüft:** macOS überhaupt (kein Mac), eine echte npm-Installation mit `claude.cmd`.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
