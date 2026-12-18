# 02: IPC weiter härten

**Früher:** `technik/32`, davor `nachlauf/01`

**What to build:** Kleine Lücken aus der Sicherheits-Review des Feinschliffs (kein bekannter Angriff, nur mit einer kompromittierten Oberfläche nutzbar).

1. `terminal.attach` (`src/main/ipc/routes/terminal.ts`): nur Sessions der eigenen Umgebung anhängen, wie `sessions.history` (A17). Heute kann ein Fenster mit der vollen ID eine Session eines anderen Ordners anhängen und hineinschreiben.
2. `terminal.showElsewhere`: nur für Sessions der eigenen Umgebung.
3. `clipboard.writeText`: wie beim Lesen nur aus dem Fenster mit Fokus.
4. `app.reportError` (`logger.ts`): Grenze je Fenster, etwa 20 je Minute, danach eine Zeile „N verworfen“. Heute kann eine Schleife den Hauptprozess bremsen und `main.log` in Sekunden überschreiben.
5. `setWindowOpenHandler` (`window-guards.ts`): Links nur nach einer Geste des Nutzers öffnen oder gedrosselt; heute öffnet jedes `window.open` mit http(s) den Browser.

**Status:** resolved

- [x] Je Punkt ein Unit-Test, der vorher scheitert
- [x] E2E grün, kein bestehender Fall angepasst außer mit Grund unter „Comments“

## Comments
- Umgesetzt (4. Dezember 2026), je mit Unit-Test, der vor der Änderung scheiterte:
  1. `terminal.attach`: Was das Fenster nicht selbst gestartet oder fortgesetzt hat, muss in seiner Umgebung stehen (`sessionInEnvironment`: Transkripte und laufende Sessions ohne Transkript, erst zwischengespeichert, dann frisch). Sonst „elsewhere“. Tests in `ipc/routes/terminal.test.ts`.
  2. `terminal.showElsewhere`: dieselbe Prüfung für die Umgebung des fragenden Fensters; `showTerminalElsewhere` ist jetzt async, `resumeFrom` wartet darauf.
  3. `clipboard.writeText`: nur aus dem Fenster mit Fokus (`ipc/routes/clipboard.test.ts`, neu).
  4. `app.reportError`: höchstens 20 je Fenster und Minute (`reportUiError`), danach eine Zeile „Fehler der Oberfläche verworfen“ mit der Zahl (`logger.test.ts`, `rate-limit.test.ts`).
  5. `setWindowOpenHandler`: höchstens fünf Links je Fenster und zehn Sekunden. Eine Geste des Nutzers sieht der Handler in Electron nicht; darum gedrosselt statt an eine Geste gebunden (`window-guards.test.ts`).
- E2E laufen am Ende des Nachlaufs einmal für alle Tickets; bis dahin bleibt Kriterium 2 offen.
- Abschluss (4. Dezember 2026): `npm run check:full` grün, E2E fake 92, real 3, sprache 1, englisch 1. Kein bestehender E2E-Fall für dieses Ticket angepasst. Kriterium 2 abgehakt → `resolved`.
