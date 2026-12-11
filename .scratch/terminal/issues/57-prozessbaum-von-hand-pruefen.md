# 57: Prozessbaum mit echter App von Hand prüfen

**What to build:** Mit den installierten Paketen für macOS Apple Silicon und Windows x64 von Hand bestätigen, dass nach dem Schließen eines Terminals kein Prozess aus ihm überlebt und der Hintergrunddienst von Claude Code unberührt bleibt (Zusage aus `terminal/25`, ADR 0018).

**Type:** task

**Blocked by:** 25, 70, 71, sessions/61

**Status:** ready-for-human — braucht einen Mac und ein gebautes Windows-Paket

Plan: [Shell](../specs/shell.md), Entscheidung 15. ADR: [0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md).

## Abnahmekriterien

- [ ] macOS, vor der Freigabe von `terminal/25`: Der Hintergrunddienst von Claude Code (`claude daemon run`) hat kein steuerndes Terminal (`ps -A -o pid= -o pgid= -o tty= -o command=` zeigt `??`), auch wenn ihn ein `claude attach` in Minimap gestartet hat; nach dem Schließen dieser Kachel läuft er weiter. Unter Linux dasselbe, wenn möglich.
- [ ] macOS: In einer Session `npm run dev` (oder `sleep 600 &` mit `trap '' HUP`) starten, die Kachel schließen; `ps -A -o pid,pgid,tty,command` zeigt nach 2 s keinen Nachkommen von `claude attach` am Terminal mehr (Session-Terminals beenden nur ihre Nachkommen, entschieden 2026-12-10; in einer Shell dasselbe für alles am Terminal). Der Dienst `claude daemon` und andere Sessions laufen weiter. Ergebnis mit Zahlen im Ticket.
- [ ] macOS: Beenden der App mit offener Session und laufendem Job; danach lebt kein Prozess aus dem Terminal.
- [ ] macOS: Im Start-Terminal eine neue Session mit `claude --bg` starten und das Start-Terminal schließen, sobald die Session läuft; danach eine Kachel dieser Session öffnen und schließen. `claude daemon run` und die Sessions im Hintergrund laufen danach weiter (`ps -A -o pid,ppid,pgid,tty,command`, vorher und 2 s danach). Session- und Start-Terminals beenden nur ihre Nachkommen am Terminal (`tree: 'descendants'`, entschieden 2026-12-10); das prüft, dass der Dienst nicht als Nachkomme am Terminal hängt.
- [ ] Windows x64, installiertes Paket (`npm run build:win`): `main.log` nennt beim Start `jobObject: geladen`; ein Kind mit `detached` (etwa `start /b` in einer Shell oder `node -e` mit `spawn(…, { detached: true })`) endet 1 s nach dem Schließen. `claude daemon` läuft weiter.

- [ ] Linux-Smoke ergänzend festhalten: Reload, Shell-Prozessbaum und Quit.

## Comments

- 2026-12-10, angelegt aus `terminal/25`: Unter Linux prüft die Konformitätssuite den Baum mit echtem node-pty (Docker gemessen), unter Windows `job-object.pty.test.ts` mit echtem ConPTY unter Node, der gebaute Helfer lud das Addon in Electron 45.5.0. Nicht geprüft: macOS von Hand, das gepackte Windows-Programm.

- 2026-12-11, technisches Grilling: Gemeinsame P0-Abnahme für [sessions/61](../../sessions/issues/61-attach-freigabe-mit-stopp-serialisieren.md), [terminal/70](70-schreiber-erst-nach-exit-freigeben.md) und [terminal/71](71-shell-start-beim-schliessen-widerrufen.md). Installiertes Windows-x64- und macOS-Apple-Silicon-Paket prüfen. Linux-Smoke ergänzt die Abnahme. Host- und Prozessidentität, Zugehörigkeit, Zeit ab Close und ab Beendigungsanforderung dokumentieren. P0 gilt erst nach dem Paketnachweis als verifiziert.

- 2026-12-11, Windows-x64-Paketprüfung auf adfa8aa5. Paket und Rauchtest bestanden. Die App hat ein echtes ConPTY-Terminal mit nachgebautem Claude geöffnet, Ausgabe gezeigt und sich ohne Restprozess des Testlaufs beendet.

- 2026-12-11, Windows-x64-Shell im Paket. main.log meldete das geladene Job-Objekt. Shell-ID 1 und die Identitäten der Testprozesse 18884 und 37164 blieben über Reload gleich (PID und Startzeit). Die Prüfung nach Reload gelang nach 2,460 s. 1,031 s nach Close waren Elternprozess und gelöstes Kind weg. Gemessen wurde ab dem IPC-Aufruf, der genaue Zeitpunkt des ersten Signals ist offen. Der bereits um 02:04:24 UTC gestartete Claude-Dienst 13224 lief nach dem Versuch weiter. Der Pakettest hat diesen Dienst nicht gestartet.

- 2026-12-11, noch offen: frühes Schließen vor bestätigter Job-Zuordnung und Zeit ab erstem Signal in der Windows-Paketabnahme. macOS Apple Silicon benötigt ein natives Paket und einen Mac für TTY, direkte und umhüllte Claude-Prozesse, Start-Terminal, laufenden Job und Quit. Linux bleibt ergänzend offen; der Docker-Linux-Dienst war nicht erreichbar. Windows-PTY-Teillauf auf 7f3c14ae: 5 ConPTY-Job-Tests bestanden, 62 Plattform- oder Electron-Fälle übersprungen.
