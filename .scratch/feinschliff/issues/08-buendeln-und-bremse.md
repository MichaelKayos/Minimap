# 08: Bündeln und Bremse: messen, dann bauen

**What to build:** Viele Sessions, die zugleich viel ausgeben, halten weder Hauptprozess noch Oberfläche auf. Die Schritte 2 und 3 aus `windows-terminal/08` sind offen, der Plan dort verspricht sie noch. Befund B5, Entscheidung F-4.

1. **Messen:** Drei Sessions geben zugleich viel aus (in jeder `claude` einen langen Text oder eine lange Liste schreiben lassen, dazu ein Fall mit `terminal-fixture.cjs`, der 5 MB schreibt). Aufzeichnen: längste Aufgabe in Oberfläche und Hauptprozess, Zahl der IPC-Nachrichten je Sekunde, Zeit vom Tastendruck bis zum Echo in einer vierten Session.
2. **Bündeln** (bauen): Der Helfer sammelt die Ausgabe je Terminal 5 ms und schickt sie als ein Stück. Das letzte Stück vor `exit` geht sofort. Unter macOS nichts ändern.
3. **Bremse** (nur bei Bedarf): Zeigt die Messung nach dem Bündeln noch Aufgaben über 50 ms oder eine wachsende Schlange, kommt die Bremse wie in VS Code: Die Oberfläche bestätigt verarbeitete Zeichen, der Helfer hält über 100 000 unbestätigten an (`pause()`), unter 5 000 läuft er weiter. Prüfen, dass `pause()` unter Windows mit dem mitgelieferten ConPTY wirkt und nichts verloren geht.
4. Die Entscheidung zu Schritt 3 steht in `windows-terminal/08` und in dessen Plan.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Messung vorher unter „Comments“, mit den vier Größen
- [ ] Unit-Tests für das Bündeln: 5 ms, Reihenfolge, letztes Stück sofort, UTF-8-Zeichen über zwei Stücke bleibt ganz
- [ ] Messung nach dem Bündeln, selbe Größen
- [ ] Entscheidung zur Bremse mit Zahlen begründet. Wenn gebaut: Unit-Tests für Anhalten und Weiterlaufen, mit echtem `claude` geprüft, dass keine Ausgabe fehlt
- [ ] `windows-terminal/08` und `windows-terminal/spec.md` sagen, was gebaut ist
- [ ] Unter macOS ändert sich nichts, Test hält es fest

## Comments

