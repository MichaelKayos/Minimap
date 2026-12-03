# 09: Schrift und Kacheln bei 125 % und 150 %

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

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Die vier Prüfungen sind gelaufen, mit Screenshots beschrieben und dem Befund unter „Comments“
- [ ] Zu jedem Befund ist die Abhilfe aus der Tabelle umgesetzt oder begründet verworfen
- [ ] Kacheln sind bei 125 % und 150 % lesbar scharf
- [ ] Die Zeichen von Claude Code sitzen in ihrer Zelle
- [ ] Mit 20 Sessions verliert keine sichtbar ihr Bild oder ihre Spaltenzahl
- [ ] Unter macOS ändert sich nichts: Alle Werte kommen aus `terminalLookFor` für `win32`, der Test für macOS bleibt grün

## Comments

- Die Kachel nutzt heute bewusst WebGL: „Ohne ist ein Zeichen etwas breiter, und das Terminal bekäme eine andere Spaltenzahl“ (`TerminalPane.vue`). Kachel und Vollbild sind dasselbe Terminal, das umzieht. Ein Wechsel des Zeichners in der Kachel darf darum die Größe der PTY nicht ändern.
- Claude Code selbst schaltet über `/terminal-setup` in VS Code die GPU-Beschleunigung aus, „to prevent garbled text“. Ein Hinweis, dass WebGL mit xterm.js und Claude Code nicht überall sauber ist.
- Treffer der Maus stimmen in skalierten xterm.js-Terminals nicht (xterm.js #6023). Die Kacheln nehmen keine Maus an (`pointer-events: none`), das bleibt so.
