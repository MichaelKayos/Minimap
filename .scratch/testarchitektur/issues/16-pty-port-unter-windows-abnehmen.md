# 16: PTY-Port unter Windows abnehmen

**Früher:** `testing/17`, davor `technik/91`

**What to build:** Die Tickets architecture/21, architecture/35, architecture/36 und 13 ändern den Weg der Terminals unter Windows, wurden aber auf einer Linux-Maschine gebaut und dort nur gegen Fakes geprüft. Dieses Ticket ist die Abnahme auf einer Windows-Maschine.

**Type:** review

**Blocked by:** architecture/35, architecture/36, 15

**Status:** ready-for-human — braucht eine Windows-Maschine

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- `npm run check:full` unter Windows (E2E und Paket).
- Die Konformitätssuite gegen den Windows-Adapter (`npm run test:pty`).
- Von Hand: Session anhängen und trennen, Stoppen, App beenden mit offenen Terminals (keine `attach`- oder `OpenConsole`-Prozesse danach), Helfer im Task-Manager beenden (Hinweis „Verbindung verloren“, Neustart des Helfers).
- `scripts/measure-pty-start.mjs` und `scripts/measure-terminal.mjs` vorher und nachher.

## Abnahmekriterien

- [ ] `npm run check:full` unter Windows grün; die Ausgabe steht unter „Comments“.
- [x] Die Konformitätssuite läuft gegen den Windows-Adapter grün.
- [ ] Die Punkte von Hand sind geprüft und unter „Comments“ festgehalten.
- [ ] Die Messwerte liegen innerhalb der bisherigen Streuung.

## Comments

Koordinator, 8. Dezember 2026: Seit architecture/21 schickt das Start-Terminal unter Windows bei einem zweiten Anlass zum Beenden (Bestätigung verlassen, Fenster schließt, Abbruch) kein `force` mehr; früher beendete der zweite `kill()` des Helfers den Prozess. Endet claude nach dem Schließen der Pseudokonsole nicht, läuft es bis zum Beenden der App weiter. Entscheidung des Nutzers: vorerst so lassen und erst ändern, wenn das Probleme macht. Bei der Abnahme prüfen, ob claude nach dem ersten Beenden zuverlässig endet und das Beenden der App nicht aufhält.

- 2026-12-12, Windows x64, Node 24, node-pty 1.2.0-beta.19, Claude Code 2.1.346. Vor der Integration des neuen Helfers unter CPU-Volllast im bereits vertrauten Minimap-Ordner. Erste Programmausgabe mit eingebautem ConPTY 3.588 ms, mit mitgeliefertem ConPTY 2.888 ms. Zehn Wiederholungen mit `measure-pty-start` ergaben 10/10 mit Ausgabe, Skriptmedian 6.811 ms und Maximum 9.395 ms. Die beiden eigens gestarteten Sessions wurden mit Exit-Code 0 gestoppt und erschienen danach nicht mehr in der Liste. Lokale Skriptkopien mit eindeutigen Namen und Prüfung der Startantwort. Keine Aussage über die Streuung bei Leerlauf. Protokolle unter `artifacts/waves/live-*.log`.

- 2026-12-12, Das zuvor vollständig übersprungene Windows-ConPTY-Modul führte im Arbeitsbaum von terminal/55 50 Fälle gegen den echten Helfer aus. Alle 50 bestanden einschließlich getrennter Prozessbäume mit unabhängigem Testdienst. Der Testdienst ist kein Claude-Dienst. Die vollständige Paketabnahme bleibt getrennt.

- 2026-12-12, Nachlauf auf Windows x64, gleicher vertrauenswürdiger Minimap-Ordner, Claude Code 2.1.346. Das Messskript startet node-pty direkt. Erste Programmausgabe mit systemeigenem ConPTY 3.189 ms und mitgeliefertem ConPTY 2.543 ms. Zehn Wiederholungen mit DA1: Skriptmedian 4.717 ms, Maximum 5.548 ms, 10/10 mit Ausgabe. Die unterschiedlichen Nebenlasten vor und nach dem Umbau erlauben keinen Schluss auf einen Geschwindigkeitsgewinn. Alle 24 eigenen Test-IDs aus beiden Paaren und beiden Zehnerläufen waren nach dem Stoppen nicht mehr unter `claude agents --json` gelistet. Kein Beenden des gemeinsam genutzten Diensts.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.

- 2026-12-13, Integrierte Windows-Abnahme des PTY-Ports einschließlich echter Electron-Suite: 50 von 50 Konformitätsfällen, drei Kompatibilitäts- und fünf native Job-Fälle bestanden. Beide parallelen Windows-Paketproben mit simuliertem Claude bestanden. Eine eigenständige Prüfung des echten Hintergrunddiensts unter macOS oder Linux folgt daraus nicht.

- 2026-12-13, Auf `a72322a1c` unter Windows x64 bestand `npm run check` im Gesamtlauf mit drei Vitest-Workern. 9.083 Tests bestanden, 36 übersprungen, 773 Dateien. `quality:change -- --base 47ca5910c` bestand. 58 native PTY-Fälle, 14 Browserfälle sowie alle Electron-Stufen bestanden (Fake 215, ein Linux-Fall übersprungen, real 4, sprache 1, englisch 1). `npm run check:full` endete erst beim Paketstarttest mit Exit 1: „App (PID 48348) nach 15 s nicht beendet. Noch laufende Prozesse: Minimap.exe (38824)“. Der isolierte Wiederholungslauf von `node scripts/package/check-package.mjs` bestand ohne Restprozesse. Die Ursache des sporadisch verzögerten Endes ist offen.
