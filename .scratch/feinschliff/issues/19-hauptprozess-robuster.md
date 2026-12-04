# 19: Hauptprozess robuster

**What to build:** Der Hauptprozess tut nichts alle zwei Sekunden, was einmal reicht, wächst nicht mit der Zeit, und eine abgestürzte Oberfläche bleibt nicht als weißes Fenster stehen. Befunde A7, A10, A14, A15.

1. **`claude` einmal auflösen** (A7): Unter Windows merkt sich die Plattform den gefundenen Start (`ClaudeLaunch`). Neu gesucht wird beim Start der App, bei „Erneut prüfen“ und wenn ein Start mit „nicht gefunden“ scheitert. So hält es macOS schon.
2. **Verläufe begrenzen** (A10): Der Speicher für gelesene Verläufe hält wenige Einträge (zuletzt benutzt zuerst, etwa vier) oder eine Obergrenze in Bytes.
3. **Abfrage überlebt Fehler** (A14): Ein Wurf in `sessions/activity.ts` beendet die Kette nicht. Der nächste Lauf ist immer geplant.
4. **Alter Stil** (A14): `stop-question.ts` und `start-terminal.ts` nutzen `scopeOf(owner).own(...)`. Die gesammelte Ausgabe in `start-terminal.ts` hat eine Obergrenze. `window-scope.ts` schreibt ins Protokoll statt auf die Konsole.
5. **Oberfläche im Protokoll** (A15): Fehler der Oberfläche (`window.onerror`, abgelehnte Promises, die zehn `console.error`) gehen über einen Eintrag im Vertrag in `main.log`, ohne Inhalte von Terminals oder Dateien. `render-process-gone` und `unresponsive` werden protokolliert. Nach einem Absturz der Oberfläche zeigt das Fenster „Die Ansicht ist abgestürzt“ mit „Neu laden“.
6. **Protokoll ohne Prozess-Ausgabe** (A15): Bei Fehlern von `claude agents` und der Login-Shell stehen Code und ein fester Text im Protokoll, nicht stdout oder stderr.
7. **Ordner `diagnostics/`** wird auf die letzten zehn Aufzeichnungen begrenzt.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Unit-Test: zehn Aufrufe von `runClaude` unter Windows suchen `claude` einmal. Nach „nicht gefunden“ einmal neu
- [ ] Aufzeichnung über zwei Minuten im Leerlauf: Zahl der `statSync` und `readFileSync` je Abfrage vorher und nachher unter „Comments“
- [ ] Unit-Test: Verlaufsspeicher hält die Obergrenze
- [ ] Unit-Test: Wurf in der Abfrage, die nächste läuft trotzdem
- [ ] E2E: Oberfläche mit Absicht abstürzen lassen. Das Fenster bietet „Neu laden“, `main.log` hat den Eintrag, nach dem Neuladen hängen die Terminals wieder
- [ ] Unit-Test: Protokoll-Eintrag bei gescheitertem `claude agents` enthält keine Ausgabe des Prozesses
- [ ] Unter macOS: Verhalten beim Auflösen unverändert, Test hält es fest

## Comments

