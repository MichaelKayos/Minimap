# 07: Größe und Schrift

**What to build:** Ein Terminal hat nach dem Anhängen immer die Breite seines Platzes, zeichnet beim Ziehen am Fenster nicht jedes Zwischenbild, und Fett ist echtes Fett. Befunde T10 bis T13.

1. **Keine verlorene Größe** (T10): Kommt eine Größe, während `attach` noch läuft, merkt der Hauptprozess sie je Session und startet die PTY damit. Die Oberfläche fragt nach dem Anhängen ihre aktuelle Größe noch einmal an.
2. **Anpassen beruhigen** (T10): Kacheln passen sich beim Ziehen am Fensterrand erst am Ende an, das Vollbild im Takt von 100 ms. Als Werte in `terminalSizingFor`, macOS behält das heutige Verhalten.
3. **WebGL-Verlust unter macOS** (T11): Das `fit()` bei verlorenem Kontext aus `0a404c9` wirkt nur noch unter macOS und ändert dort das Verhalten. Entfernen oder als Wert, der unter macOS aus ist.
4. **Schrift** (T12): `new FontFace(..., { weight: '200 700' })`. Die Schrift lädt beim Start der Oberfläche, nicht erst mit dem ersten Terminal. Die Schrittliste wartet darauf.
5. **Linien** (T13): Bei echten 125 % und 150 % im Vollbild prüfen: Linie über der Eingabe, `│`, Rahmen von Dialogen in `claude`. Sind sie gestrichelt, die Zelle auf ganze Geräte-Pixel bringen (Schriftgröße je Skalierung). Sonst den Befund in ADR 0003 ergänzen.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unit-Test im Hauptprozess: Größe während laufendem `attach` gilt beim Start der PTY
- [ ] Mit echtem `claude`: Umgebung öffnen und sofort maximieren. Jede Session zeichnet in voller Breite, ohne weitere Größenänderung
- [ ] Aufzeichnung beim Ziehen am Fensterrand mit zehn Kacheln: Zahl der `fit()`-Aufrufe je Kachel vorher und nachher unter „Comments“
- [ ] Fett in `claude` (Überschrift „Claude Code“) ist nicht künstlich: Vergleichsbild vorher und nachher bei 100 % und 150 % unter `assets/`
- [ ] Erster Start auf frischem Profil: Schrittliste erscheint gleich in Cascadia Mono, kein Wechsel der Schrift
- [ ] Befund zu den Linien mit Bildern bei 125 % und 150 %, Entscheidung unter „Comments“
- [ ] Unter macOS: Werte für Größe und Zeichnen wie vor `0a404c9`, Test hält es fest

## Comments

