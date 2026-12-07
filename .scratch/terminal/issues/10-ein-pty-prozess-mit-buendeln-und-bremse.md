# 10: Ein PTY-Prozess für alle, mit Bündeln und Bremse

**Früher:** `windows-terminal/08`

**What to build:** Unter Windows laufen alle PTYs in **einem** Hilfsprozess, der beim Start der App schon bereitsteht. Er bündelt die Ausgabe je Terminal und hält eine PTY an, wenn die Oberfläche nicht nachkommt. Heute startet `windows-pty.ts` je Terminal einen eigenen `utilityProcess` und reicht jedes Stück Ausgabe einzeln durch. Das ist der Aufbau von VS Code (ein PTY-Prozess, `TerminalDataBufferer`, Bestätigungen). Zieht 7.1 und 7.3 aus dem [Architektur-Plan](../../../docs/review/spec.md) für Windows vor.

1. **Ein Prozess.** `windows-pty-process.ts` verwaltet viele PTYs, jede Nachricht trägt die Nummer ihres Terminals. Der Prozess startet mit der App (`app.whenReady`), nicht mit dem ersten Terminal. `TerminalSpawner` und alles in `terminals.ts` bleiben, wie sie sind.
2. **Bündeln.** Ausgabe je Terminal 5 ms sammeln, dann als ein Stück schicken. Das letzte Stück vor dem Ende eines Prozesses geht sofort. *Gebaut in Feinschliff 08, mit einer Abweichung: Das erste Stück nach einer Pause geht sofort (siehe Comments).*
3. **Bremse.** *Nicht gebaut, nach Messung nicht nötig (Feinschliff 08, siehe Comments).* Die Oberfläche bestätigt je 5000 Zeichen, die xterm.js verarbeitet hat (Rückruf von `terminal.write`). Über 100 000 unbestätigten Zeichen ruft der Helfer `pause()` der PTY, unter 5000 `resume()`. Werte wie VS Code.
4. **Absturz.** Endet der Helfer unerwartet, enden alle Terminals mit einer Meldung in ihrer Fläche („Die Terminalverbindung ist abgebrochen.“) und einem Knopf „Neu verbinden“. Die Sessions laufen weiter, sie gehören Claude Code. Der Helfer startet neu. Kein Herzschlag: `utilityProcess` meldet sein Ende.
5. **Beenden.** Beim Beenden der App: alle PTYs beenden, höchstens 250 ms auf letzte Ausgabe und insgesamt höchstens 5 s warten, dann den Helfer beenden. Das Warten in `will-quit` (`pendingTerminalExits`) bleibt.

**Reihenfolge im Ticket:** erst Schritt 1 allein ausliefern und messen. Schritt 2 und 3 nur, wenn die Aufzeichnung aus Ticket 01 zeigt, dass die Oberfläche bei viel Ausgabe aus mehreren Sessions hängt.

**Blocked by:** 04, 05

**Status:** ready-for-agent

- [x] Unter Windows läuft für alle Terminals ein Hilfsprozess (`app.getAppMetrics`), auch bei zehn Sessions
- [ ] `terminal:conpty-start` ist beim ersten Terminal nicht langsamer als bei den folgenden: Der Helfer steht schon
- [x] Die Unit-Tests zu `terminals.ts` laufen unverändert. Neue Tests: zwei Terminals im selben Helfer vertauschen keine Ausgabe, das Ende des einen lässt das andere laufen
- [x] Test: Endet der Helfer, melden alle Terminals ihr Ende, und ein neues Anhängen geht danach
- [x] Falls Schritt 2 und 3 gebaut werden: Unit-Tests für Bündeln (5 ms, letztes Stück sofort) und Bremse (Anhalten über 100 000, Weiterlaufen unter 5000). Mit echtem `claude` prüfen, dass `pause()` unter Windows wirkt und nichts verloren geht (gebaut ist nur Schritt 2, mit Unit-Tests in `terminal/15`; Schritt 3 nach Messung nicht gebaut, `pause()` darum nicht geprüft)
- [x] Speicher und Startzeit vor und nach der Änderung stehen unter „Comments“
- [x] App beenden mit fünf offenen Terminals: kein `OpenConsole.exe`, `conhost.exe` oder `claude.exe attach` bleibt zurück
- [x] Unter macOS ändert sich nichts: Dort startet node-pty weiter im Hauptprozess (nur durch den Unit-Test `app/pty-spawner.test.ts` belegt, nach der Beta nicht neu geprüft)

## Comments

- node-pty ist nicht für mehrere Threads gebaut, ein eigener Prozess ist der erprobte Weg (VS Code: `ptyHostMain.ts`).
- `pty.spawn` blockiert unter Windows rund 70 bis 130 ms je Aufruf. In einem gemeinsamen Helfer blockiert das die anderen Terminals für diese Zeit, nicht mehr die Oberfläche. Mit Ticket 07 starten höchstens zwei zugleich.
- Ob `pause()` unter Windows den Prozess wirklich bremst, ist nicht geprüft (siehe [Recherche](../specs/windows-terminal-research.md), Abschnitt 4).
- Umgesetzt (2026-12-04): Schritte 1, 4 und 5. Schritte 2 und 3 (Bündeln, Bremse) nicht gebaut: Wie im Ticket verlangt erst Schritt 1 messen. Eine Aufzeichnung mit viel Ausgabe aus mehreren Sessions zugleich gibt es noch nicht; die Aufzeichnungen unten zeigen nur das Anhängen.
  - `windows-pty-host.ts`: die Logik des Helfers, rein und getestet (`windows-pty-host.test.ts`). Viele PTYs nach Nummer, `force` als zweite Stufe beim Beenden (`process.kill(pid)` statt eines zweiten `pty.kill`, #983). `windows-pty-process.ts` ist nur noch der Einstieg im `utilityProcess`.
  - `windows-pty.ts`: ein gemeinsamer Helfer, `startPtyHelper()` beim Start der App (`index.ts`, nur `win32`), `stopPtyHelper()` beim Beenden. Endet er unerwartet, bekommt jedes Terminal „Die Terminalverbindung ist abgebrochen.“ als Ausgabe und den Exit-Code `CONNECTION_LOST_EXIT_CODE` (`shared/terminal.ts`). Er startet sofort neu, außer er stürzte schon in der ersten Sekunde ab; dann erst mit dem nächsten Terminal, damit kein Kreislauf entsteht.
  - `TerminalPane.vue`: Bei diesem Code steht unten über dem letzten Bild die Meldung, im Vollbild mit „Neu verbinden“ (`retryAttach`). Vor dem ersten Bild zeigen die Schritte aus Ticket 06 die Meldung mit „Erneut versuchen“. Den Absturz mit echtem Helfer habe ich nicht ausgelöst; nur Unit-Tests auf der Seite des Hauptprozesses.
  - Beenden: `will-quit` wartet wie bisher auf `pendingTerminalExits`, jetzt höchstens 5 s, dann endet der Helfer. Die 250 ms „auf letzte Ausgabe“ habe ich nicht eigens gebaut: Der Helfer schickt `exit` erst nach der letzten Ausgabe derselben PTY, und `waitForExit` wartet auf `exit`.
  - `index.ts` nimmt `platform.id` statt `process.platform` für den neuen Aufruf. Mit einem vierten `process.platform` meldete ESLint plötzlich auch die drei alten Stellen in `index.ts` (Regel „process.platform steht nur in src/main/app“), mit drei nicht. Warum, habe ich nicht geklärt.
- Messungen mit echtem `claude` 2.1.336, `D:\Projects\test`, Diagnose-Aufzeichnung beim Öffnen der Umgebung:
  - Vorher (Stand b5ed548, 9 Sessions): 9 Hilfsprozesse zu je 38–42 MB privat, zusammen rund 360 MB. `terminal:conpty-start` 211–360 ms je Terminal (der Prozessstart je Terminal steckt darin).
  - Nachher, Lauf 2 (10 Sessions): ein Hilfsprozess mit 168 MB privat. `terminal:conpty-start` der Reihe nach 112, 189, 73, 138, 87, 159, 66, 140, 78, 148 ms. Das jeweils zweite eines Paares wartet auf das erste, weil ein Helfer nacheinander startet. Alle zehn hängen an, letztes Bild nach 4,7 s (vorher mit 9 Sessions 5,8 s).
  - Nachher, Lauf 1 (8 Sessions, zwei hatten sich schon selbst beendet): erstes und zweites `conpty-start` 1 852 und 1 917 ms, danach 89–212 ms. In derselben Sekunde hing die Hauptschleife bis 966 ms, während die Umgebung lud (`claude.agents` 3,5 s, `sdk.listSessions` 1,4 s). Einzeln mit `ELECTRON_RUN_AS_NODE` gemessen dauert der erste Start im frischen Prozess 80 ms. Vermutlich kam die Meldung „started“ also nur spät im Hauptprozess an; geprüft ist das nicht.
  - Darum bleibt „erstes nicht langsamer“ offen: In Lauf 2 war das erste 112 ms, die folgenden ersten eines Paares 66–87 ms; in Lauf 1 deutlich langsamer.
  - Speicher aller Prozesse zusammen schwankt mit der GPU (vorher 1 291 MB, nachher 619–1 079 MB), taugt also nicht als Vergleich. Der Helfer allein: 360 → 168 MB.
- Beenden mit sieben offenen Terminals (Fenster schließen): danach 0 `OpenConsole.exe`, 0 `claude.exe … attach`. `conhost.exe` vorher und nachher 16, alle von anderen Programmen oder den Sessions selbst (Eltern: `claude.exe` der Hintergrund-Sessions, `cmd.exe`, `codex.exe`, …). Mit zehn Terminals noch einmal: 0 `attach`, 0 `OpenConsole`.
- E2E: 56 bestanden, 1 gescheitert (die bekannte „speichert eine Diagnoseaufzeichnung …“).
- macOS nicht geprüft. Dort ändert sich nichts am Ablauf: `spawnPty` bleibt `undefined`, `startPtyHelper` läuft nur unter `win32`; der neue Exit-Code kommt dort nie vor.
- Nachtrag 4. Dezember 2026: Beim e2e-Lauf erschien im Helfer „Assertion failed … `remove_pty_baton(baton->id)`“ (node-pty `conpty.cc`, Zeile 106). Ursache ist node-pty 1.1.0: Die Liste der offenen PTYs hat keine Sperre, und enden mehrere Terminals im selben Prozess zugleich, kommen sich die Threads in die Quere. Mit einem Prozess je Terminal kam das nie vor. Nachgestellt ohne die App, behoben in node-pty 1.2 (microsoft/node-pty#922). Die App nimmt darum `1.2.0-beta.19`, siehe [ADR 0006](../../../docs/adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md).
- Nachtrag Feinschliff 08 (4. Dezember 2026): Schritt 2 gebaut, Schritt 3 nicht.
  - Bündeln in `windows-pty-host.ts` (`batchMs: 5` aus `windows-pty-process.ts`): Das erste Stück nach einer Pause geht sofort, was danach kommt, sammelt der Helfer je Terminal 5 ms; das letzte Stück vor `exit` geht sofort, eine halbe UTF-16-Zeichenhälfte wartet aufs nächste Stück. Abweichung vom Plan: Mit reinen 5 ms stieg die Zeit vom Tastendruck bis zum Echo im Median von 2 auf 16 ms, weil ein Timer unter Windows frühestens nach rund 15 ms feuert.
  - Gemessen mit drei Sessions zu je 5 MB Ausgabe (`terminal-fixture.cjs`, E2E „bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben“): Datennachrichten an die Oberfläche 2 823–2 870 → 162–170; längste Aufgabe der Oberfläche vorher und nachher unter 50 ms (keine `longtask`); Hauptprozess höchstens 26–33 ms; Echo im Median 2 ms, höchstens 68–84 ms. Mit echtem `claude` (drei Sessions schreiben je eine Liste mit 300 Zeilen, Echo in einer vierten): vorher 23, nachher 21 Datennachrichten je Sekunde, keine Aufgabe über 50 ms, Hauptprozess höchstens 34/35 ms, Echo im Median 13/12 ms, höchstens 41/49 ms.
  - Bremse nicht gebaut: keine Aufgabe über 50 ms, keine wachsende Schlange (das Echo bleibt während der Ausgabe gleich schnell). Das ConPTY fasst schnelle Ausgabe selbst zu Bildern zusammen; 5 MB sind in rund 0,6 s durch. Ob `pause()` mit dem mitgelieferten ConPTY wirkt, bleibt darum ungeprüft.
- Feinschliff 23 (4. Dezember 2026): zwei Kriterien abgehakt. Bündeln und Bremse: Bedingung trifft nicht ganz zu, gebaut ist nur Schritt 2, mit Unit-Tests. macOS: `ptySpawnerFor('darwin', …)` gibt keinen Helfer zurück (`app/pty-spawner.test.ts`, `terminal/13`); auf einem Mac nicht gelaufen. Status bleibt `ready-for-agent`: „erstes `conpty-start` nicht langsamer“ misst `terminal/17` an der paketierten App.
- Nachtrag 4. Dezember 2026 (Feinschliff 24, Paket): `terminal:conpty-start` beim ersten Terminal 37 ms gegen Median 19 ms der folgenden (Aufzeichnung 1), 28 ms gegen Median 34 ms (Aufzeichnung 2). Einmal also langsamer, um 18 ms; der Helfer stand beide Male schon (gestartet 6 bis 7 s vorher). Kriterium nicht abgehakt. Größenänderungen beim Ziehen (10 s, 288 Schritte): je Terminal eine mitten im Ziehen und eine am Ende, Ziel erreicht.
- Gebündelt (6. Dezember 2026): Die Messung ist Teil von [Zehn Sessions auf einem Rechner mit genug Speicher messen](19-zehn-sessions-mit-genug-speicher-messen.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Ob die verfehlten Zielwerte und die Bremse so bleiben, entscheidet [Verfehlte Zielwerte und die Bremse: entscheiden](21-verfehlte-zielwerte-und-bremse-entscheiden.md).
