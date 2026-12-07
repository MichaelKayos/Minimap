# 15: Bündeln und Bremse: messen, dann bauen

**Früher:** `feinschliff/08`

**What to build:** Viele Sessions, die zugleich viel ausgeben, halten weder Hauptprozess noch Oberfläche auf. Die Schritte 2 und 3 aus `terminal/10` sind offen, der Plan dort verspricht sie noch. Befund B5, Entscheidung F-4.

1. **Messen:** Drei Sessions geben zugleich viel aus (in jeder `claude` einen langen Text oder eine lange Liste schreiben lassen, dazu ein Fall mit `terminal-fixture.cjs`, der 5 MB schreibt). Aufzeichnen: längste Aufgabe in Oberfläche und Hauptprozess, Zahl der IPC-Nachrichten je Sekunde, Zeit vom Tastendruck bis zum Echo in einer vierten Session.
2. **Bündeln** (bauen): Der Helfer sammelt die Ausgabe je Terminal 5 ms und schickt sie als ein Stück. Das letzte Stück vor `exit` geht sofort. Unter macOS nichts ändern.
3. **Bremse** (nur bei Bedarf): Zeigt die Messung nach dem Bündeln noch Aufgaben über 50 ms oder eine wachsende Schlange, kommt die Bremse wie in VS Code: Die Oberfläche bestätigt verarbeitete Zeichen, der Helfer hält über 100 000 unbestätigten an (`pause()`), unter 5 000 läuft er weiter. Prüfen, dass `pause()` unter Windows mit dem mitgelieferten ConPTY wirkt und nichts verloren geht.
4. Die Entscheidung zu Schritt 3 steht in `terminal/10` und in dessen Plan.

**Blocked by:** 13

**Status:** resolved

- [x] Messung vorher unter „Comments“, mit den vier Größen
- [x] Unit-Tests für das Bündeln: 5 ms, Reihenfolge, letztes Stück sofort, UTF-8-Zeichen über zwei Stücke bleibt ganz
- [x] Messung nach dem Bündeln, selbe Größen
- [x] Entscheidung zur Bremse mit Zahlen begründet. Wenn gebaut: Unit-Tests für Anhalten und Weiterlaufen, mit echtem `claude` geprüft, dass keine Ausgabe fehlt
- [x] `terminal/10` und `terminal/specs/windows-terminal.md` sagen, was gebaut ist
- [x] Unter macOS ändert sich nichts, Test hält es fest

## Comments
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (723 Unit-Tests), `npm run test:e2e` (66 + 2), Messungen mit echtem `claude` 2.1.336 in `D:\Projects\test`.
- Messwerkzeug: E2E „bleibt bedienbar, wenn drei Sessions zugleich je 5 MB ausgeben“ (neue Arten in `terminal-fixture.cjs`: `flut…` schreibt nach einem Signal 5 MB farbige Zeilen, `echo…` gibt jede Eingabe zurück). Gemessen: längste Aufgabe der Oberfläche (`PerformanceObserver` `longtask`), Verzögerung der Hauptschleife (`monitorEventLoopDelay`, 10 ms), Datennachrichten `terminal.data` an das Fenster je Sekunde, Zeit von `terminal.write` bis zum Echo in einer vierten Session (20-mal). Mit echtem `claude` dasselbe über den Inspector des Hauptprozesses: drei Sessions schreiben je eine nummerierte Liste mit 300 Zeilen, Echo 40-mal in der vierten (danach wieder gelöscht).
- Vorher (zwei Läufe E2E / ein Lauf echt):
  - E2E: Oberfläche keine Aufgabe über 50 ms; Hauptprozess höchstens 26–33 ms; 2 823–2 870 Datennachrichten in rund 1 s; Echo Median 2 ms, höchstens 75–84 ms. Die Flut ist nach 0,6 s durch: Das ConPTY fasst schnelle Ausgabe selbst zu Bildern zusammen.
  - Echt (92 s): keine Aufgabe über 50 ms; Hauptprozess höchstens 34 ms (p99 22); 23 Datennachrichten je Sekunde; Echo Median 13 ms, höchstens 41 ms.
- Bündeln gebaut (`windows-pty-host.ts`, `batchMs: 5` nur im Helfer unter Windows). Abweichung vom Ticket (F-4): Das erste Stück nach einer Pause geht sofort, erst was danach kommt, wird 5 ms gesammelt. Grund, gemessen: Mit reinem Sammeln stieg das Echo im Median von 2 auf 16–17 ms, weil ein Timer unter Windows frühestens nach rund 15 ms feuert. Das letzte Stück vor `exit` geht sofort; eine erste UTF-16-Hälfte am Ende eines Stücks wartet auf die zweite.
- Unit-Tests: erstes Stück sofort, danach 5 ms gesammelt, Reihenfolge je Terminal, nach einem ruhigen Takt wieder sofort; letztes Stück vor dem Ende; Zeichen aus zwei Hälften über die Grenze eines Stücks bleibt ganz; ohne Wert geht jede Ausgabe sofort. Hinweis: node-pty liefert unter Windows schon Zeichenketten, Bytes eines UTF-8-Zeichens kommen hier nie getrennt an; geprüft ist darum das Zeichenpaar.
- Nachher:
  - E2E (zwei Läufe): Oberfläche keine Aufgabe über 50 ms; Hauptprozess höchstens 25–29 ms; 162–170 Datennachrichten (vorher rund 2 850); Echo Median 2 ms, höchstens 68–73 ms.
  - Echt (62 s): keine Aufgabe über 50 ms; Hauptprozess höchstens 35 ms (p99 23); 21 Datennachrichten je Sekunde; Echo Median 12 ms, höchstens 49 ms. `claude` schreibt langsam genug, dass sich dort wenig bündeln lässt.
- Bremse: nicht gebaut. Weder vorher noch nachher eine Aufgabe über 50 ms, und das Echo blieb während der Ausgabe gleich schnell (keine wachsende Schlange). Ob `pause()` mit dem mitgelieferten ConPTY wirkt, ist darum nicht geprüft. Steht so in `terminal/10` und in `terminal/specs/windows-terminal.md`.
- macOS: Dort gibt es keinen Helfer (`pty-spawner.test.ts`: „unter macOS weiter im Hauptprozess“), und ohne `batchMs` geht jede Ausgabe sofort (Unit-Test). Nicht auf macOS geprüft; keine Datei unter `adapters/platform/darwin*` geändert.
- Beim Bauen ist mir ein Schreibfehler eines Hilfsskripts passiert, der `windows-pty-host.ts` leerte; aus Git wiederhergestellt, bevor etwas committet war.
