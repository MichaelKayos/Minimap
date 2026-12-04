# Ein PTY-Helfer für alle Terminals unter Windows

Unter Windows laufen alle Terminals der App in **einem** Hilfsprozess, dem PTY-Helfer (`utilityProcess` mit dem Namen „Minimap ConPTY“). Er startet mit der App, nicht mit dem ersten Terminal, und hält jedes Terminal unter einer Nummer. Der Hauptprozess spricht mit ihm über Nachrichten (`windows-pty.ts`); die Logik des Helfers steht rein und getestet in `windows-pty-host.ts`, `windows-pty-process.ts` ist nur der Einstieg. Unter macOS gibt es keinen Helfer: node-pty läuft dort weiter im Hauptprozess (`app/pty-spawner.ts`).

Vorher startete jedes Terminal einen eigenen Hilfsprozess. Gemessen mit neun Sessions: neun Prozesse zu je 38 bis 42 MB privat, zusammen rund 360 MB. Mit einem Helfer und zehn Sessions: 168 MB. node-pty direkt im Hauptprozess kam nicht in Frage: `pty.spawn` blockiert unter Windows 70 bis 130 ms je Aufruf, im Hauptprozess hieße das eine stehende Oberfläche beim Öffnen einer Umgebung. VS Code hat denselben Aufbau (ein PTY-Prozess für alle).

Was der Helfer zusätzlich tut, weil er alle Terminals sieht:

- **Bündeln:** Ausgabe je Terminal 5 ms sammeln. Das erste Stück nach einer Pause geht sofort, sonst stiege das Echo eines Tastendrucks unter Windows auf rund 16 ms. Das letzte Stück vor dem Ende geht sofort. Eine Bremse (`pause()` bei vielen unbestätigten Zeichen) ist nicht gebaut: Gemessen gab es keine Aufgabe über 50 ms und keine wachsende Schlange.
- **DA1:** Das mitgelieferte ConPTY fragt vor dem Programm `ESC[c` und wartet sonst bis zu 3 s. Der Helfer beantwortet die Abfrage im Vorspann selbst.
- **Beenden:** Die zweite Stufe beendet nur mit einer PID über 0 den Prozess (`process.kill(0)` träfe unter Windows den Helfer selbst). Hängt ein Start 30 s, endet der Helfer.
- **Absturz:** Endet der Helfer unerwartet, bekommen alle Terminals „Die Terminalverbindung ist abgebrochen.“ und einen eigenen Exit-Code. Der Helfer startet neu, außer er stürzte schon in der ersten Sekunde ab. Die Oberfläche hängt jedes verlorene Terminal einmal von selbst neu an und sagt einmal je Fenster, was passiert ist. Die Sessions laufen weiter, sie gehören Claude Code. Grund und stderr des Helfers stehen in `main.log`.

Verworfen: ein Helfer je Terminal (Speicher, Startzeit) und node-pty im Hauptprozess (blockiert). Mehrere Helfer mit fester Größe wären ein Mittelweg; dafür gab es keinen gemessenen Grund.

Was es kostet: Ein Absturz trifft alle Terminals zugleich, nicht nur eines. node-pty 1.1.0 war dafür nicht gebaut und stürzte ab, wenn mehrere Terminals im selben Prozess zugleich endeten; darum die Beta ([ADR 0006](0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md)). Starten zwei Terminals zugleich, wartet das zweite auf das erste, weil ein Helfer nacheinander startet; die Staffel beim Anhängen (höchstens zwei zugleich) hält das klein.

Grundlage: Ticket `windows-terminal/08` (`.scratch/windows-terminal/issues/08-ein-pty-prozess-mit-buendeln-und-bremse.md`), gehärtet in `feinschliff/02`, Bündeln in `feinschliff/08`, Neu verbinden in `feinschliff/06`. Umgesetzt am 4. Dezember 2026, als ADR nachgetragen in Feinschliff 23.
