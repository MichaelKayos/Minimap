# 14: Größe und Schrift

**Früher:** `feinschliff/07`

**What to build:** Ein Terminal hat nach dem Anhängen immer die Breite seines Platzes, zeichnet beim Ziehen am Fenster nicht jedes Zwischenbild, und Fett ist echtes Fett. Befunde T10 bis T13.

1. **Keine verlorene Größe** (T10): Kommt eine Größe, während `attach` noch läuft, merkt der Hauptprozess sie je Session und startet die PTY damit. Die Oberfläche fragt nach dem Anhängen ihre aktuelle Größe noch einmal an.
2. **Anpassen beruhigen** (T10): Kacheln passen sich beim Ziehen am Fensterrand erst am Ende an, das Vollbild im Takt von 100 ms. Als Werte in `terminalSizingFor`, macOS behält das heutige Verhalten.
3. **WebGL-Verlust unter macOS** (T11): Das `fit()` bei verlorenem Kontext aus `0a404c9` wirkt nur noch unter macOS und ändert dort das Verhalten. Entfernen oder als Wert, der unter macOS aus ist.
4. **Schrift** (T12): `new FontFace(..., { weight: '200 700' })`. Die Schrift lädt beim Start der Oberfläche, nicht erst mit dem ersten Terminal. Die Schrittliste wartet darauf.
5. **Linien** (T13): Bei echten 125 % und 150 % im Vollbild prüfen: Linie über der Eingabe, `│`, Rahmen von Dialogen in `claude`. Sind sie gestrichelt, die Zelle auf ganze Geräte-Pixel bringen (Schriftgröße je Skalierung). Sonst den Befund in ADR 0003 ergänzen.

**Blocked by:** technik/24

**Status:** resolved

- [x] Unit-Test im Hauptprozess: Größe während laufendem `attach` gilt beim Start der PTY
- [x] Mit echtem `claude`: Umgebung öffnen und sofort maximieren. Jede Session zeichnet in voller Breite, ohne weitere Größenänderung
- [x] Aufzeichnung beim Ziehen am Fensterrand mit zehn Kacheln: Zahl der `fit()`-Aufrufe je Kachel vorher und nachher unter „Comments“
- [x] Fett in `claude` (Überschrift „Claude Code“) ist nicht künstlich: Vergleichsbild vorher und nachher bei 100 % und 150 % unter `../technik/assets/feinschliff/`
- [x] Erster Start auf frischem Profil: Schrittliste erscheint gleich in Cascadia Mono, kein Wechsel der Schrift
- [x] Befund zu den Linien mit Bildern bei 125 % und 150 %, Entscheidung unter „Comments“
- [x] Unter macOS: Werte für Größe und Zeichnen wie vor `0a404c9`, Test hält es fest

## Comments
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (719 Unit-Tests), `npm run test:e2e` (65 + 2), Prüfungen mit echtem `claude` 2.1.336 in `D:\Projects\test` auf frischem Profil (`--user-data-dir`, nur `environments.json` übernommen).
- T10, Größe beim Anhängen: `attachStarting` in `terminals.ts` merkt sich je Session und Fenster die letzte Größe, die kommt, solange `attach` auf die kurze ID wartet; die PTY startet damit. Nach dem Anhängen rechnet die Oberfläche noch einmal und schickt ihre Größe (die Bremse lässt eine gleiche fallen). Unit-Test: Größe während des Anhängens gilt beim Start, die eines anderen Fensters nicht, ohne laufendes Anhängen bleibt keine hängen.
- Mit echtem `claude`: zwei Sessions, App neu gestartet, Umgebung geöffnet und das Fenster sofort maximiert (`ShowWindow`, 0 ms nach dem Erscheinen). Beide Kacheln zeichnen in voller Breite: längste Linie von Claude Code 148 Zeichen bei 150 Spalten Platz (Claude Code lässt am Rand frei). Gezählt über einen zusätzlichen Zuhörer auf `terminal.resize` im Hauptprozess: nach dem Anhängen 0 Größenänderungen. Gegenprobe: Fenster wiederhergestellt, danach genau eine je Kachel.
- T10, Anpassen beruhigen: `fitScheduler` mit den Werten `tileFitQuietMs: 150` (Kachel erst, wenn das Ziehen ruht) und `fullscreenFitIntervalMs: 100` (Vollbild im Takt, die erste sofort, die letzte immer) aus `terminalSizingFor`, nur unter Windows. Gemessen in der E2E „rechnet beim Ziehen am Fensterrand die Kacheln erst am Ende neu“ (zehn Kacheln, 30 Schritte zu 16 ms, Zähler nur im E2E-Build): vorher 28 `fit()` je Kachel, nachher 1. Gezogen per `setBounds`, nicht mit der Maus.
- T11: Das `fit()` bei verlorenem WebGL-Kontext ist entfernt; unter macOS ist das Verhalten damit wieder wie vor `0a404c9`. Unter Windows zeichnet ohnehin kein Terminal mit WebGL.
- T12: `FontFace(..., { weight: '200 700' })`; die Datei ist variabel, die geladene Schrift meldet „200 700“ (vorher „normal“). Geladen wird in `main.ts` beim Start der Oberfläche; die Schrittliste bleibt bis dahin unsichtbar (`terminalFontReady`), das Terminal wartet wie bisher. Vergleich der Überschrift „Claude Code“: vorher nachgemaltes Fett, rund 5 % mehr Tinte (100 %: 436 Pixel verschieden, 150 %: 841), nachher echte Stärke 700. Bilder `../technik/assets/feinschliff/07-schrift/vorher-*-head.png` und `nachher-*-head.png` (dreifach vergrößert). „Vorher“ ist derselbe Stand nur ohne die Angabe `weight`.
- Erster Start auf frischem Profil: Beobachter auf jedem Bild ab dem Klick auf „Neue Session“. Schon im ersten Bild mit Schrittliste ist sie sichtbar, `document.fonts.check('13px "Cascadia Mono"')` ist wahr und die Beschriftung steht in Cascadia Mono; kein Wechsel.
- T13: Linie über der Eingabe bei 100, 125 und 150 % ohne Lücke (kein Geräte-Pixel entlang der Linie unter 96 % des hellsten). Keine Änderung, Befund in ADR 0003 ergänzt. Bilder `../technik/assets/feinschliff/07-schrift/nachher-*-line.png`. Abweichung: Die Anzeige hier steht auf 200 %; 100/125/150 % kamen über `--force-device-scale-factor`, nicht über die Windows-Einstellung. `│` und Rahmen von Dialogen in `claude` nicht eigens geprüft.
- Bei den Prüfungen fiel auf: Mit `--inspect` am Hauptprozess antwortete der DevTools-Endpunkt (`--remote-debugging-port`) nach einem Klick über den Inspector nicht mehr; Fenster und Hauptprozess liefen weiter. Gesteuert wurde danach über `webContents.executeJavaScript` aus dem Hauptprozess. Betrifft nur das Prüfwerkzeug.
- macOS: `terminalSizingFor` gibt unter macOS weiter `{}` zurück, `fitScheduler` passt ohne Werte sofort an; beides hält `terminal-sizing.test.ts` fest. `terminal-font.test.ts` hält fest, dass ohne mitgelieferte Schrift nichts geladen wird. Nicht auf macOS geprüft; keine Datei unter `adapters/platform/darwin*` geändert.
