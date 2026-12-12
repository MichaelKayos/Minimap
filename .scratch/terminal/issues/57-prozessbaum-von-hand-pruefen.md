# 57: Prozessbaum mit echter App von Hand prüfen

**What to build:** Mit den installierten Paketen für macOS Apple Silicon und Windows x64 von Hand bestätigen, dass nach dem Schließen eines Terminals kein Prozess aus ihm überlebt und der Hintergrunddienst von Claude Code unberührt bleibt (Zusage aus `terminal/25`, ADR 0018).

**Type:** task

**Blocked by:** 25, 70, 71, sessions/61

**Status:** ready-for-human — Windows-Paket geprüft, macOS Apple Silicon und ergänzender Linux-Smoke offen

Plan: [Shell](../specs/shell.md), Entscheidung 15. ADR: [0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md).

## Abnahmekriterien

- [ ] macOS, vor der Freigabe von `terminal/25`: Der Hintergrunddienst von Claude Code (`claude daemon run`) hat kein steuerndes Terminal (`ps -A -o pid= -o pgid= -o tty= -o command=` zeigt `??`), auch wenn ihn ein `claude attach` in Minimap gestartet hat; nach dem Schließen dieser Kachel läuft er weiter. Unter Linux dasselbe, wenn möglich.
- [ ] macOS: In einer Session `npm run dev` (oder `sleep 600 &` mit `trap '' HUP`) starten, die Kachel schließen; `ps -A -o pid,pgid,tty,command` zeigt nach 2 s keinen Nachkommen von `claude attach` am Terminal mehr (Session-Terminals beenden nur ihre Nachkommen, entschieden 2026-12-10; in einer Shell dasselbe für alles am Terminal). Der Dienst `claude daemon` und andere Sessions laufen weiter. Ergebnis mit Zahlen im Ticket.
- [ ] macOS: Beenden der App mit offener Session und laufendem Job; danach lebt kein Prozess aus dem Terminal.
- [ ] macOS: Im Start-Terminal eine neue Session mit `claude --bg` starten und das Start-Terminal schließen, sobald die Session läuft; danach eine Kachel dieser Session öffnen und schließen. `claude daemon run` und die Sessions im Hintergrund laufen danach weiter (`ps -A -o pid,ppid,pgid,tty,command`, vorher und 2 s danach). Session- und Start-Terminals beenden nur ihre Nachkommen am Terminal (`tree: 'descendants'`, entschieden 2026-12-10); das prüft, dass der Dienst nicht als Nachkomme am Terminal hängt.
- [x] Windows x64, installiertes Paket (`npm run build:win`): `main.log` nennt beim Start `jobObject: geladen`; ein Kind mit `detached` (etwa `start /b` in einer Shell oder `node -e` mit `spawn(…, { detached: true })`) endet 1 s nach dem Schließen. `claude daemon` läuft weiter.

- [ ] Linux-Smoke ergänzend festhalten: Reload, Shell-Prozessbaum und Quit.

## Comments

- 2026-12-10, angelegt aus `terminal/25`: Unter Linux prüft die Konformitätssuite den Baum mit echtem node-pty (Docker gemessen), unter Windows `job-object.pty.test.ts` mit echtem ConPTY unter Node, der gebaute Helfer lud das Addon in Electron 45.5.0. Nicht geprüft: macOS von Hand, das gepackte Windows-Programm.

- 2026-12-11, technisches Grilling: Gemeinsame P0-Abnahme für [sessions/61](../../sessions/issues/61-attach-freigabe-mit-stopp-serialisieren.md), [terminal/70](70-schreiber-erst-nach-exit-freigeben.md) und [terminal/71](71-shell-start-beim-schliessen-widerrufen.md). Installiertes Windows-x64- und macOS-Apple-Silicon-Paket prüfen. Linux-Smoke ergänzt die Abnahme. Host- und Prozessidentität, Zugehörigkeit, Zeit ab Close und ab Beendigungsanforderung dokumentieren. P0 gilt erst nach dem Paketnachweis als verifiziert.

- 2026-12-11, Windows-x64-Paketprüfung auf adfa8aa5. Paket und Rauchtest bestanden. Die App hat ein echtes ConPTY-Terminal mit nachgebautem Claude geöffnet, Ausgabe gezeigt und sich ohne Restprozess des Testlaufs beendet.

- 2026-12-11, Windows-x64-Shell im Paket. main.log meldete das geladene Job-Objekt. Shell-ID 1 und die Identitäten der Testprozesse 18884 und 37164 blieben über Reload gleich (PID und Startzeit). Die Prüfung nach Reload gelang nach 2,460 s. 1,031 s nach Close waren Elternprozess und gelöstes Kind weg. Gemessen wurde ab dem IPC-Aufruf, der genaue Zeitpunkt des ersten Signals ist offen. Der bereits um 02:04:24 UTC gestartete Claude-Dienst 13224 lief nach dem Versuch weiter. Der Pakettest hat diesen Dienst nicht gestartet.

- 2026-12-11, noch offen: frühes Schließen vor bestätigter Job-Zuordnung und Zeit ab erstem Signal in der Windows-Paketabnahme. macOS Apple Silicon benötigt ein natives Paket und einen Mac für TTY, direkte und umhüllte Claude-Prozesse, Start-Terminal, laufenden Job und Quit. Linux bleibt ergänzend offen; der Docker-Linux-Dienst war nicht erreichbar. Windows-PTY-Teillauf auf 7f3c14ae: 5 ConPTY-Job-Tests bestanden, 62 Plattform- oder Electron-Fälle übersprungen.

- 2026-12-11, erneute Abnahme auf `4b0781fb`, Windows 11 Pro x64 10.0.26300, Electron 45.7.0. `npm run build:win` und der Rauchtest des unveränderten Pakets waren erfolgreich. `main.log` bestätigte das geladene Job-Objekt. Über Reload blieben Shell-ID 1, Elternprozess 34192 und abgekoppeltes Kind 48012 samt Startzeiten erhalten. Wieder sichtbar nach 1,883 s, beide Prozesse nach Close innerhalb von gemessenen 1,030 s weg (`artifacts/windows-acceptance-4b0781fb/stock-shell-reload-close.log`).

- Der separat instrumentierte Build desselben Stands protokollierte die erste Beendigungsanforderung im ConPTY-Helfer. Beim Schließen der zugeordneten Shell waren Elternprozess 47684 und abgekoppeltes Kind 33512 spätestens 1,083 s nach Close und 1,081 s nach dem ersten Signal weg. Der Aufruf zum Erzwingen der Baumbeendigung folgte 1,009 s nach dem ersten Signal. Beim bestätigten Quit waren Elternprozess 39412 und Kind 48892 spätestens nach 140 ms ab Quit beziehungsweise 135 ms ab Signal weg. Minimap endete mit Code 0. Der unabhängig laufende Claude-Dienst 13224 hatte vor und nach beiden Prüfungen dieselbe Startzeit (02:04:24.6838800 UTC). Die kontrollierten Shells starteten ihn nicht.

- Acht frühe Schließvorgänge erreichten den Helfer vor bekannter PID und bestätigter Job-Zuordnung. Alle acht PTYs meldeten Exit und keine der acht anschließend erfassten PIDs lebte noch. Gemessen wurden 1,079–1,143 s ab Close und 1,060–1,124 s ab der ersten Beendigungsanforderung. In dieser frühen Variante wurde mangels fertiger Shell kein abgekoppeltes Kind gestartet. Der Schließversuch belegt die Windows-Vorgabe von einer Sekunde nicht. Rohdaten: `artifacts/windows-acceptance-4b0781fb/native-lifecycle.log` und `native-pty-timeline.jsonl`. macOS Apple Silicon und der ergänzende Linux-Smoke bleiben offen.

- `npm run test:pty` auf `4b0781fb`: alle 5 Windows-ConPTY-Job-Tests bestanden. 62 plattform- oder laufzeitabhängige Fälle wurden übersprungen (`artifacts/windows-acceptance-4b0781fb/windows-pty.log`).

- Zusätzlicher direkter Claude-Lauf im instrumentierten Windows-Paket. Die Attach-PTY 47108 war einem Job zugeordnet und meldete Exit 73 ms nach dem ersten Signal (`real-pty-timeline-first.jsonl`). Ein frischer Versuch mit einer eigenen echten Hintergrundsession bestätigte Quit mit weiterlaufender Session und erneutes Attach mit derselben Session-ID. Claude-Dienst 37968 behielt dabei seine PID und Startzeit (19:58:29.7083300 UTC). Der nachfolgende interaktive Stoppversuch lieferte innerhalb des Beobachtungsfensters keinen Beleg für das Ende der Hintergrundsession. Die eigene Fixture wurde anschließend gezielt per CLI beendet. `artifacts/windows-acceptance-4b0781fb/real-lifecycle-direct.log` und `real-direct-cleanup.log`.

- 2026-12-11, Windows-x64-Nachlauf. Die unveränderte Basis wartete 1.007 ms ab erstem Signal, bevor der Helfer den Job hart beendete. Beide Testprozesse waren spätestens nach 1.072 ms weg. Das neu gebaute Paket fordert das harte Ende nach 750 ms an. Im instrumentierten Paket waren Elternprozess 46960 und abgekoppeltes Kind 29816 spätestens nach 770 ms ab Close bzw. 768 ms ab erstem Signal weg. Beim bestätigten Quit waren beide Testprozesse spätestens 143 ms ab Signal weg. Der fremde Claude-Dienst 37968 behielt in beiden Läufen seine PID und Startzeit. Der unveränderte Paketbau enthielt das Job-Addon und bestand den Stock-Smoke.

- Acht sehr frühe Paket-Closes erreichten den Helfer weiterhin vor der Job-Zuordnung. Alle PTYs meldeten Exit und danach war keine ihrer PIDs noch aktiv. Zwei getrennte Reihen mit demselben node-pty und mitgelieferten ConPTY-Pfad unterschieden Prozessende von der gepufferten Exit-Meldung: Die bei der ersten Anforderung noch unbekannte PID wurde in 16 Fällen lebend gesehen und war spätestens 267 ms nach der Close-Anforderung weg. Die Meldung kam erst nach 1.124–3.217 ms. Das bestätigt den frühen Fall für die Shell-Wurzel. Ein Kind vor der Job-Zuordnung wurde damit nicht geprüft.

- Nach gezieltem Verlust des bestätigten, eigenen ConPTY-Helfers im Paket startete ein anderer Helfer. Die App hängte ohne Klick neu an und zeigte markierte Ausgabe nach 2.355 ms. Die Schreibfreigabe bleibt ohne Prozessnachweis gesperrt. Protokolle unter `artifacts/windows-lifecycle-followup/`: `close-after.log`, `early-close.log`, `helper-after.log`, `stock-smoke.log`. macOS Apple Silicon und Linux bleiben offen.

- „Session beenden“ wurde mit einer echten eigenen Hintergrundsession und bestätigter Attach-Ausgabe auf der Paketbasis und im neuen unveränderten Paket verifiziert. Die App fragte nach, trennte das Terminal, prüfte die Session erneut und meldete Erfolg. Auf beiden Ständen verschwand die Session aus Claudes aktiver Liste. Der vorherige Versuch hatte die kurze CLI-ID anstelle der Session-ID verwendet und den tatsächlichen Attach-Zustand nicht belegt. Protokolle `end-attached-baseline.log` und `end-attached-stock.log` unter `artifacts/windows-lifecycle-followup/`.

- 2026-12-11, vollständiger Wiederholungslauf von `npm run check` auf Windows x64, Stand `8297be3e`, mit `--maxWorkers=4` für Vitest. Exit-Code 0. 655 Testdateien bestanden, 7.947 Tests bestanden und 31 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und Qualitätsprüfung bestanden. Protokoll `artifacts/windows-lifecycle-followup/check-four-workers.log`. Die native Abnahme auf macOS Apple Silicon und der ergänzende Linux-Smoke bleiben offen.

- 2026-12-12, Erneute Paketprobe auf Windows x64, `dist/win-unpacked/Minimap.exe`, ConPTY mit `jobObject: geladen`. Beide Shell-Prozesse (32988 und 14028) überstanden Reload (3.447 ms). 774 ms nach Close war keiner mehr da. Auch der Paket-Smoke endete ohne Restprozess. `artifacts/next/shell.log`, `smoke.log` und `budget-repeat.log`. Kein erneuter Versuch mit echtem Claude-Dienst. macOS Apple Silicon und der ergänzende Linux-Smoke bleiben offen.
