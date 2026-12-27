# 11: Schrift und Kacheln bei 125 % und 150 %

**Früher:** `windows-terminal/09`

**What to build:** Erst messen, dann nur beheben, was sich zeigt. Unter Windows sind gebrochene Skalierungen (125 %, 150 %) üblich, die Schrift des Terminals hängt davon ab, was installiert ist, und die Kacheln zeigen ein per `transform: scale(0.7)` verkleinertes WebGL-Bild. Alle drei können unscharf oder versetzt aussehen. Geprüft hat das noch niemand.

## Prüfen (mit Screenshots unter „Comments“)

1. **Schärfe.** Vollbild und Kachel bei 100 %, 125 % und 150 %, je einmal mit und ohne WebGL. Fenster zwischen zwei Bildschirmen mit verschiedener Skalierung verschieben.
2. **Zeichen von Claude Code.** Eine Session mit Antwort, Werkzeugaufruf, Aufgabenliste und laufender Anzeige. Haben `⏺ ✻ ⎿ ✓ ◐` und Rahmenzeichen die richtige Breite, oder überlappen sie die Nachbarzelle? Woher kommt das Zeichen, wenn „Cascadia Mono“ es nicht hat?
3. **Ohne Cascadia Mono.** Auf einem Windows ohne Windows Terminal fehlt die Schrift, dann gilt Consolas. Stimmt die Spaltenzahl, sieht es gleich aus?
4. **Mehr als 16 Sessions.** Chromium erlaubt 16 WebGL-Kontexte je Fenster und nimmt dann den ältesten weg. Was passiert mit Kachel und Spaltenzahl der Session, die ihren Kontext verliert?

## Abhilfen, je nach Befund

| Befund | Abhilfe |
|---|---|
| Kachel unscharf | Kacheln zeichnen ohne WebGL. Text im DOM bleibt beim Verkleinern scharf. Nur wenn die Spaltenzahl dabei gleich bleibt (Ticket 05, Schritt 4), sonst in der Kachel eine kleinere Schrift statt `transform` |
| Zeichen überlappen | `rescaleOverlappingGlyphs: true` (VS Code setzt es). Schriftfolge ergänzen: `"Cascadia Mono", Consolas, "Segoe UI Symbol", "Segoe UI Emoji", monospace` |
| Aussehen hängt von installierter Schrift ab | Schrift mitliefern, nur unter Windows (Entscheidung E-3): Cascadia Mono (OFL) per `@font-face`, vor `terminal.open` auf `document.fonts.load` warten |
| Kontext geht verloren | nach `onContextLoss` einmal `fit()`. `WebglAddon.dispose()` gibt den Kontext in 0.19 nicht frei (xterm.js #6068): nach `dispose` `WEBGL_lose_context.loseContext()` rufen. WebGL nur für Terminals im Vollbild |

**Blocked by:** 04

**Status:** ready-for-human — Luis: in den Anzeigeeinstellungen von Windows 125 % und 150 % einstellen, Kacheln und Vollbild ansehen und das Fenster zwischen zwei Bildschirmen mit verschiedener Skalierung verschieben.

- [ ] Die vier Prüfungen sind gelaufen, mit Screenshots beschrieben und dem Befund unter „Comments“
- [x] Zu jedem Befund ist die Abhilfe aus der Tabelle umgesetzt oder begründet verworfen
- [ ] Kacheln sind bei 125 % und 150 % lesbar scharf
- [x] Die Zeichen von Claude Code sitzen in ihrer Zelle
- [x] Mit 20 Sessions verliert keine sichtbar ihr Bild oder ihre Spaltenzahl
- [x] Unter macOS ändert sich nichts: Alle Werte kommen aus `terminalLookFor` für `win32`, der Test für macOS bleibt grün (nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft)

## Comments

- Die Kachel nutzt heute bewusst WebGL: „Ohne ist ein Zeichen etwas breiter, und das Terminal bekäme eine andere Spaltenzahl“ (`TerminalPane.vue`). Kachel und Vollbild sind dasselbe Terminal, das umzieht. Ein Wechsel des Zeichners in der Kachel darf darum die Größe der PTY nicht ändern.
- Claude Code selbst schaltet über `/terminal-setup` in VS Code die GPU-Beschleunigung aus, „to prevent garbled text“. Ein Hinweis, dass WebGL mit xterm.js und Claude Code nicht überall sauber ist.
- Treffer der Maus stimmen in skalierten xterm.js-Terminals nicht (xterm.js #6023). Die Kacheln nehmen keine Maus an (`pointer-events: none`), das bleibt so.

### Prüfungen (2026-12-04, Claude Code 2.1.336, Stand 6830116)

Dieser Rechner hat einen Bildschirm mit 200 %. 100, 125 und 150 % sind mit `--force-device-scale-factor` nachgestellt, nicht über die Anzeigeeinstellungen von Windows. Ohne WebGL mit `--disable-webgl`. Bilder in `../assets/windows-terminal/09-*.jpg` (Ausschnitte aus Bildschirmfotos).

1. **Schärfe.** Vollbild bei 100, 125, 150 und 200 % mit WebGL scharf (`09-100-webgl-vollbild`, `09-125-webgl-vollbild`, `09-150-webgl-vollbild`, `09-200-webgl-vollbild-zeichen`), ohne WebGL bei 200 % ebenso (`09-200-dom-vollbild`). Die Kachel ist so scharf, wie ihre Bildpunkte es erlauben: bei 150 % gut lesbar (`09-150-webgl-kachel`), bei 125 % und 100 % klein, aber lesbar (`09-125-webgl-kachel`, `09-100-webgl-kachel`). Mit und ohne WebGL gleich weich (`09-125-dom-kachel`); die Unschärfe kommt vom Verkleinern, nicht vom Zeichner. Verschieben zwischen zwei Bildschirmen nicht geprüft: Es gibt hier nur einen.
2. **Zeichen von Claude Code.** Antwort (`●`), Werkzeugaufruf mit `⎿`, Aufgabenliste mit `◻`, laufende Anzeige (`✻`, `·`), Rahmenlinien und das Logo aus Blockzeichen: Alle sitzen in ihrer Zelle, mit WebGL und ohne (`09-200-webgl-aufgaben-werkzeug`). Gemessen mit Canvas bei 13 px: `⏺` 11,2 px, `✻ ✢` 11,55 px, `⎿` 11 px; diese Zeichen hat Cascadia Mono nicht, Chromium nimmt sie aus einer Ersatzschrift (welcher, lässt sich im Canvas nicht sagen; vorhanden sind Segoe UI Symbol und Segoe UI Emoji). xterm.js zwängt sie trotzdem in die Zelle; ein Überlappen war auf keinem Bild zu sehen. Ohne WebGL zeigt das Logo feine Fugen zwischen den Blöcken, weil sie dann aus der Schrift kommen.
3. **Ohne Cascadia Mono.** Nur gemessen, nicht auf einem Windows ohne die Schrift angesehen: Cascadia Mono 7,62 px je Zeichen, Consolas 7,15 px. Mit Consolas also rund 6 % mehr Spalten und ein anderes Bild. Die Spaltenzahl hängt damit davon ab, ob Windows Terminal installiert ist.
4. **Mehr als 16 Sessions.** E2E mit zwanzig Sessions (Testprogramm statt `claude`), vorher: Drei Kacheln verloren ihren WebGL-Kontext und zeichneten danach im DOM. Ihre Zelle war 7,619 px statt 7,0 px breit, also 113 statt 123 Spalten; die PTY bekam eine neue Größe. WebGL rundet die Zelle auf ganze Bildpunkte, das DOM nicht. Mit zwei Zeichnern lässt sich das nicht verhindern.

### Abhilfen

| Befund | Entscheidung |
|---|---|
| Kachel unscharf | Kein eigener Befund: Mit und ohne WebGL gleich, es liegt am Verkleinern. „Kacheln ohne WebGL“ ist trotzdem gekommen, aus Befund 4. Eine kleinere Schrift statt `transform` verworfen: Kachel und Vollbild sind dasselbe Terminal und müssen dieselbe Spaltenzahl haben (Ticket 05). |
| Zeichen überlappen | Nicht gesehen. `rescaleOverlappingGlyphs` gilt nur für WebGL und ist mit Befund 4 hinfällig; die Schriftfolge bleibt `"Cascadia Mono", Consolas, monospace`. |
| Aussehen hängt von installierter Schrift ab | Umgesetzt (ADR 0004): Cascadia Mono v2407.24 als `woff2` mitgeliefert, nur unter Windows per `FontFace` geladen, `TerminalPane.vue` und `StartTerminal.vue` warten vor `terminal.open` darauf (`terminal-font.ts`). |
| Kontext geht verloren | Umgesetzt anders als in der Tabelle (ADR 0003, mit dem Nutzer entschieden): Unter Windows zeichnen alle Terminals im DOM (`terminalDrawingFor`). „WebGL nur im Vollbild“ verworfen, weil jeder Umzug den Zeichner und damit die Spaltenzahl wechselte; `loseContext()` nach `dispose` ist ohne WebGL unnötig. |

Nachher: E2E „behält bei zwanzig Sessions in jeder Kachel Bild und Spaltenzahl“ grün, alle zwanzig 113 Spalten, Zelle 7,619 px. Mit echtem `claude` bei 125 % ohne WebGL: Text scharf, Zeichen in ihrer Zelle, Logo mit Fugen.

### Offen

- Die Skalierungen sind nachgestellt, nicht über Windows eingestellt; zwei Bildschirme nicht geprüft. Darum bleiben das erste und dritte Kriterium offen.
- Dass die mitgelieferte Schrift auf einem Windows ohne Cascadia Mono wirklich greift, ist nicht gesehen: Hier ist sie installiert, und eine installierte und die mitgelieferte sehen gleich aus.
- Wie sich der DOM-Zeichner bei viel schneller Ausgabe aus mehreren Sessions verhält, ist nicht gemessen (gehört zu den Schritten 2 und 3 aus Ticket 08).
- E2E: 57 bestanden, 1 gescheitert (die bekannte „speichert eine Diagnoseaufzeichnung …“). Ein Lauf davor scheiterte zehnfach, als auf C: nur noch 178 MB frei waren; derselbe Lauf mit freiem Platz ging durch.
- Feinschliff 23 (4. Dezember 2026): Status auf `ready-for-human`. Offen sind nur noch das erste und dritte Kriterium, und beide brauchen echte Skalierung über Windows und einen zweiten Bildschirm. `terminal/14` hat die Linien bei 125 % und 150 % wieder nur mit `--force-device-scale-factor` gemessen (ADR 0003). Die Werte kommen heute aus `terminalLookFor` und `terminalDrawingFor` (`terminal-look.ts`).
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
