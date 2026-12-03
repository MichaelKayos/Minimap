# 15: Umgebung einmal auflösen, dann direkt starten (Arbeitspaket 2.2)

**What to build:** Zuerst messen: die Dauer von `zsh -l -i -c true` und die Last der Statusabfrage alle 2 Sekunden auf macOS. Dann liest macOS einmal über die Login-Shell, wo `claude` liegt und welche Variablen gelten. Windows sucht wie heute im `PATH`, zusätzlich nach `claude.cmd`, das eine Installation über npm anlegt (Befund D5). Danach starten beide Systeme das Programm direkt, auch in der PTY. Ist `claude` kein Programm, sondern ein Alias oder eine Funktion, bleibt der heutige Weg über die Shell als Rückfall hinter demselben Interface. „Erneut prüfen“ und jeder App-Start lesen neu. Heute startet jeder `claude`-Aufruf auf macOS eine Login-Shell, fest `zsh`, und die Ausgabe der Startdateien wird mit Marken weggeschnitten (Befund A7 im [Review](../../../docs/review/review.md)). Bezug: [Plan](../../../docs/review/spec.md), Phase 2, Arbeitspaket 2.2.

**Blocked by:** [14](14-claude-cli-als-adapter.md); Entscheidung E-2 (`claude` einmal über die Login-Shell auflösen statt bei jedem Aufruf), festzuhalten als ADR unter `docs/adr/`

**Status:** needs-info

- [ ] Entscheidung E-2 ist gefallen und steht als ADR unter `docs/adr/`, mit den Messwerten
- [ ] Die Statusabfrage startet auf macOS keinen Shell-Prozess mehr
- [ ] `afterMarker` und `SHOW_ALL_AFTER_MS` werden nur noch im Rückfall gebraucht
- [ ] Unter Windows wird auch `claude.cmd` gefunden und gestartet
- [ ] Ein Test deckt den Fall ab, dass `claude` ein Alias oder eine Funktion ist

## Comments

- `needs-info`, bis E-2 entschieden ist. Empfehlung des Plans: ja, nach der Messung, mit Rückfall auf die Shell. Preis: Änderungen an den Startdateien wirken erst nach „Erneut prüfen“ oder einem Neustart. E-2 widerspricht Abschnitt 3 der Spezifikation.
- Die Messung braucht einen Mac. Auf dem Windows-Rechner dieses Branches lässt sie sich nicht machen.
- `claude.cmd` lässt sich nicht ohne Shell starten (`cmd.exe /c` oder `shell: true`); das gehört in den Adapter und in die PTY-Fabrik unter Windows.
