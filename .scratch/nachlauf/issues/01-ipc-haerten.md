# 01: IPC weiter härten

**What to build:** Kleine Lücken aus der Sicherheits-Review des Feinschliffs (kein bekannter Angriff, nur mit einer kompromittierten Oberfläche nutzbar).

1. `terminal.attach` (`src/main/ipc/routes/terminal.ts`): nur Sessions der eigenen Umgebung anhängen, wie `sessions.history` (A17). Heute kann ein Fenster mit der vollen ID eine Session eines anderen Ordners anhängen und hineinschreiben.
2. `terminal.showElsewhere`: nur für Sessions der eigenen Umgebung.
3. `clipboard.writeText`: wie beim Lesen nur aus dem Fenster mit Fokus.
4. `app.reportError` (`logger.ts`): Grenze je Fenster, etwa 20 je Minute, danach eine Zeile „N verworfen“. Heute kann eine Schleife den Hauptprozess bremsen und `main.log` in Sekunden überschreiben.
5. `setWindowOpenHandler` (`window-guards.ts`): Links nur nach einer Geste des Nutzers öffnen oder gedrosselt; heute öffnet jedes `window.open` mit http(s) den Browser.

**Status:** ready-for-agent

- [ ] Je Punkt ein Unit-Test, der vorher scheitert
- [ ] E2E grün, kein bestehender Fall angepasst außer mit Grund unter „Comments“

## Comments
