# 08: Ein PTY-Prozess für alle, mit Bündeln und Bremse

**What to build:** Unter Windows laufen alle PTYs in **einem** Hilfsprozess, der beim Start der App schon bereitsteht. Er bündelt die Ausgabe je Terminal und hält eine PTY an, wenn die Oberfläche nicht nachkommt. Heute startet `windows-pty.ts` je Terminal einen eigenen `utilityProcess` und reicht jedes Stück Ausgabe einzeln durch. Das ist der Aufbau von VS Code (ein PTY-Prozess, `TerminalDataBufferer`, Bestätigungen). Zieht 7.1 und 7.3 aus dem [Architektur-Plan](../../../docs/review/spec.md) für Windows vor.

1. **Ein Prozess.** `windows-pty-process.ts` verwaltet viele PTYs, jede Nachricht trägt die Nummer ihres Terminals. Der Prozess startet mit der App (`app.whenReady`), nicht mit dem ersten Terminal. `TerminalSpawner` und alles in `terminals.ts` bleiben, wie sie sind.
2. **Bündeln.** Ausgabe je Terminal 5 ms sammeln, dann als ein Stück schicken. Das letzte Stück vor dem Ende eines Prozesses geht sofort.
3. **Bremse.** Die Oberfläche bestätigt je 5000 Zeichen, die xterm.js verarbeitet hat (Rückruf von `terminal.write`). Über 100 000 unbestätigten Zeichen ruft der Helfer `pause()` der PTY, unter 5000 `resume()`. Werte wie VS Code.
4. **Absturz.** Endet der Helfer unerwartet, enden alle Terminals mit einer Meldung in ihrer Fläche („Die Terminalverbindung ist abgebrochen.“) und einem Knopf „Neu verbinden“. Die Sessions laufen weiter, sie gehören Claude Code. Der Helfer startet neu. Kein Herzschlag: `utilityProcess` meldet sein Ende.
5. **Beenden.** Beim Beenden der App: alle PTYs beenden, höchstens 250 ms auf letzte Ausgabe und insgesamt höchstens 5 s warten, dann den Helfer beenden. Das Warten in `will-quit` (`pendingTerminalExits`) bleibt.

**Reihenfolge im Ticket:** erst Schritt 1 allein ausliefern und messen. Schritt 2 und 3 nur, wenn die Aufzeichnung aus Ticket 01 zeigt, dass die Oberfläche bei viel Ausgabe aus mehreren Sessions hängt.

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [ ] Unter Windows läuft für alle Terminals ein Hilfsprozess (`app.getAppMetrics`), auch bei zehn Sessions
- [ ] `terminal:conpty-start` ist beim ersten Terminal nicht langsamer als bei den folgenden: Der Helfer steht schon
- [ ] Die Unit-Tests zu `terminals.ts` laufen unverändert. Neue Tests: zwei Terminals im selben Helfer vertauschen keine Ausgabe, das Ende des einen lässt das andere laufen
- [ ] Test: Endet der Helfer, melden alle Terminals ihr Ende, und ein neues Anhängen geht danach
- [ ] Falls Schritt 2 und 3 gebaut werden: Unit-Tests für Bündeln (5 ms, letztes Stück sofort) und Bremse (Anhalten über 100 000, Weiterlaufen unter 5000). Mit echtem `claude` prüfen, dass `pause()` unter Windows wirkt und nichts verloren geht
- [ ] Speicher und Startzeit vor und nach der Änderung stehen unter „Comments“
- [ ] App beenden mit fünf offenen Terminals: kein `OpenConsole.exe`, `conhost.exe` oder `claude.exe attach` bleibt zurück
- [ ] Unter macOS ändert sich nichts: Dort startet node-pty weiter im Hauptprozess

## Comments

- node-pty ist nicht für mehrere Threads gebaut, ein eigener Prozess ist der erprobte Weg (VS Code: `ptyHostMain.ts`).
- `pty.spawn` blockiert unter Windows rund 70 bis 130 ms je Aufruf. In einem gemeinsamen Helfer blockiert das die anderen Terminals für diese Zeit, nicht mehr die Oberfläche. Mit Ticket 07 starten höchstens zwei zugleich.
- Ob `pause()` unter Windows den Prozess wirklich bremst, ist nicht geprüft (siehe [Recherche](../research.md), Abschnitt 4).
