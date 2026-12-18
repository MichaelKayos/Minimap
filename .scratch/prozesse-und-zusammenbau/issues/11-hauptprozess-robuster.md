# 11: Hauptprozess robuster

**Früher:** `reliability/02`, davor `technik/26`, davor `feinschliff/19`

**What to build:** Der Hauptprozess tut nichts alle zwei Sekunden, was einmal reicht, wächst nicht mit der Zeit, und eine abgestürzte Oberfläche bleibt nicht als weißes Fenster stehen. Befunde A7, A10, A14, A15.

1. **`claude` einmal auflösen** (A7): Unter Windows merkt sich die Plattform den gefundenen Start (`ClaudeLaunch`). Neu gesucht wird beim Start der App, bei „Erneut prüfen“ und wenn ein Start mit „nicht gefunden“ scheitert. So hält es macOS schon.
2. **Verläufe begrenzen** (A10): Der Speicher für gelesene Verläufe hält wenige Einträge (zuletzt benutzt zuerst, etwa vier) oder eine Obergrenze in Bytes.
3. **Abfrage überlebt Fehler** (A14): Ein Wurf in `sessions/activity.ts` beendet die Kette nicht. Der nächste Lauf ist immer geplant.
4. **Alter Stil** (A14): `stop-question.ts` und `start-terminal.ts` nutzen `scopeOf(owner).own(...)`. Die gesammelte Ausgabe in `start-terminal.ts` hat eine Obergrenze. `window-scope.ts` schreibt ins Protokoll statt auf die Konsole.
5. **Oberfläche im Protokoll** (A15): Fehler der Oberfläche (`window.onerror`, abgelehnte Promises, die zehn `console.error`) gehen über einen Eintrag im Vertrag in `main.log`, ohne Inhalte von Terminals oder Dateien. `render-process-gone` und `unresponsive` werden protokolliert. Nach einem Absturz der Oberfläche zeigt das Fenster „Die Ansicht ist abgestürzt“ mit „Neu laden“.
6. **Protokoll ohne Prozess-Ausgabe** (A15): Bei Fehlern von `claude agents` und der Login-Shell stehen Code und ein fester Text im Protokoll, nicht stdout oder stderr.
7. **Ordner `diagnostics/`** wird auf die letzten zehn Aufzeichnungen begrenzt.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human — Luis prüft auf einem Mac das Auflösen von `claude` (Test dazu fehlt dort)

Luis prüft auf einem Mac, dass `claude` dort wie vorher gefunden wird und eine Session startet (letztes Kriterium).

- [x] Unit-Test: zehn Aufrufe von `runClaude` unter Windows suchen `claude` einmal. Nach „nicht gefunden“ einmal neu
- [x] Aufzeichnung über zwei Minuten im Leerlauf: Zahl der `statSync` und `readFileSync` je Abfrage vorher und nachher unter „Comments“
- [x] Unit-Test: Verlaufsspeicher hält die Obergrenze
- [x] Unit-Test: Wurf in der Abfrage, die nächste läuft trotzdem
- [x] E2E: Oberfläche mit Absicht abstürzen lassen. Das Fenster bietet „Neu laden“, `main.log` hat den Eintrag, nach dem Neuladen hängen die Terminals wieder
- [x] Unit-Test: Protokoll-Eintrag bei gescheitertem `claude agents` enthält keine Ausgabe des Prozesses
- [ ] Unter macOS: Verhalten beim Auflösen unverändert, Test hält es fest

## Comments

- Umgesetzt 4. Dezember 2026 (Commits 6cd8c12 und 9feedbb, der zweite nur für den E2E-Fall).
- **`claude` einmal auflösen:** `createWindowsPlatform` merkt sich den gefundenen Start; `findClaude` („Erneut prüfen“, Start der App) sucht neu, ein Start, dessen Datei fehlt, sucht einmal neu und versucht es wieder. Unit-Test „claude unter Windows einmal suchen (A7)“: zehn Aufrufe, eine Suche; nach verschwundener Datei eine zweite.
- **Aufzeichnung, zwei Minuten Leerlauf** mit offener Umgebung `D:\Projects\test`, gezählt mit einem `--require`-Zähler im Hauptprozess (`fs`-Aufrufe und Worker): `statSync` vorher 2 921 in 120 s (rund 47 je Abfrage alle 2 s), nachher 58, alle beim Start, danach 0. `readFileSync` vorher 29, nachher 33, beide nur beim Start. `existsSync` und neue Worker unverändert (rund 1 je Sekunde und 1 je 2 s, die Abfrage selbst).
- **Verläufe:** `RecentCache` (zuletzt benutzt zuerst) mit vier Einträgen in `transcripts.ts`; Unit-Test hält die Obergrenze.
- **Abfrage:** `poll()` plant den nächsten Lauf im `finally`; Unit-Test mit Wurf.
- **Alter Stil:** `stop-question.ts` und `start-terminal.ts` über `scopeOf(owner).own/disown`; gesammelte Ausgabe beim Start höchstens 64 KB (das Ende bleibt); `window-scope.ts` schreibt über `logError`.
- **Oberfläche im Protokoll:** Vertragseintrag `app.reportError` (feste Grenzen je Feld), `report-error.ts` im Renderer (`error`, `unhandledrejection`, Vue-Fehler, die acht `console.error`). `render-process-gone` und `unresponsive` stehen in `main.log` (`page-health.ts`). Nach einem Absturz fragt eine Meldung des Systems „Die Ansicht ist abgestürzt“ mit „Neu laden“ und „Fenster schließen“. **Abweichung:** eine Meldung des Systems, keine Seite im Fenster; die Seite ist ja gerade weg.
- **E2E:** Der Fall löst `error` und `unhandledrejection` selbst aus. Gemessen: Würfe und Ablehnungen aus Code, den WebDriver einschleust, meldet Chromium der Seite nicht, Inline-Skripte sperrt die CSP; der Weg ab dem Listener ist damit geprüft, das Auslösen durch Chromium selbst nicht. Danach stürzt das Projektfenster ab (`forcefullyCrashRenderer`), die Meldung kommt, `main.log` hat „Oberfläche abgestürzt“, und nach „Neu laden“ zeigt die Kachel wieder die Ausgabe ihres Terminals (gelesen über den Hauptprozess, weil ChromeDriver am abgestürzten Tab hängen bleibt). Einzeln grün; die volle Suite folgt in Ticket 25.
- **Protokoll ohne Ausgabe:** Fehler von `claude agents` stehen als `commandFailed(…, exitCode)` ohne stdout/stderr; Unit-Test. Bei der Login-Shell unter macOS fällt stderr weg (`darwin.ts`), **nicht auf macOS geprüft**.
- **`diagnostics/`:** `pruneRecordings` hält die letzten zehn, Unit-Test.
- Fehler in Arbeits-Threads der Vorschau bleiben in deren Konsole (dort gibt es die Brücke nicht).
- Offen: macOS. `darwin.ts` sucht `claude` wie vorher (Auflösung unverändert); einen neuen Test, der das festhält, gibt es nicht, und auf einem Mac ist nichts geprüft.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
