# 08: Größe: richtig anhängen, ruhig ändern

**Früher:** `windows-terminal/05`

**What to build:** `claude attach` zeichnet bei jeder Größenänderung den ganzen Bildschirm neu (rund 4 KB je Änderung, siehe [Recherche](../specs/windows-terminal-research.md)). Unter Windows soll die PTY darum so selten wie möglich eine neue Größe bekommen: gleich in der richtigen Größe anhängen, beim Ziehen am Fensterrand bremsen.

1. **In der richtigen Größe anhängen.** `TerminalPane.vue` hängt heute direkt nach `terminal.open` und `fit()` an. Steht das Layout da noch nicht (Schrift nicht geladen, Ziel noch nicht eingehängt, Start-Ansicht noch im Aufbau), folgt sofort eine zweite Größe. Vorgehen wie in herdr: höchstens 100 ms auf ein ruhiges Layout warten (`document.fonts.ready` und ein Bild ohne Änderung der Größe), dann anhängen. Danach in der ersten Sekunde keine Größenänderung, außer das Fenster ändert sich wirklich.
2. **Nur echte Änderungen.** Eine Größe geht nur an die PTY, wenn sich Spalten oder Zeilen ändern. Null-Größen und Terminals ohne Platz (im Parkbereich) schicken nichts.
3. **Beim Ziehen bremsen.** Heute gilt die Bremse von 100 ms nur beim Ziehen am Teiler (`store.dividerMoving`). Unter Windows gilt sie für jede Folge von Änderungen: die erste sofort, dann höchstens eine je 100 ms, die letzte immer. Der Wert kommt von der Plattform, unter macOS bleibt es beim heutigen Verhalten.
4. **Nach einem Wechsel des Zeichners passt es wieder.** Verliert ein Terminal seinen WebGL-Kontext, zeichnet xterm.js ohne WebGL mit etwas anderer Zellbreite. Danach läuft einmal `fit()`.
5. **Kachel und Vollbild haben dieselbe Größe.** Das gilt schon (`--terminal-frame-inset`). Ein Test hält fest, dass der Umzug zwischen Kachel und Vollbild keine Größenänderung auslöst.

**Blocked by:** 04

**Status:** resolved

- [x] `terminal:resize` zeigt nach dem Anhängen in der ersten Sekunde keine Änderung
- [x] Zehn Sekunden Ziehen am Fensterrand: höchstens zehn Größenänderungen je Sekunde an die PTY, die letzte entspricht der Endgröße
- [x] Unit-Test für die Bremse: erste sofort, Folge gebündelt, letzte kommt an, gleiche Größe geht nicht doppelt raus
- [x] E2E: Umzug zwischen Kachel und Vollbild ändert die Spaltenzahl nicht
- [x] Mit echtem `claude`: Fenster maximieren, verkleinern, am Rand ziehen, Teiler ziehen. Kein Bild in falscher Breite danach
- [x] Unter macOS ändert sich nichts: Die Bremse ist dort aus, ein Unit-Test hält den Wert fest (nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft)

## Comments

- VS Code bremst nur Spalten (100 ms) und schickt Zeilen sofort, weil dort der Umbruch der teure Teil ist. `claude attach` läuft im Alternativ-Bildschirm und zeichnet bei jeder Änderung neu. Darum hier beide.
- Claude Code hat offene Fehler zu falscher Breite nach Größenänderung (#80123, #110661). Bleibt nach diesem Ticket ein Bild in falscher Breite stehen, hilft laut den Berichten eine echte Größenänderung (eine Spalte weniger, dann wieder zurück). Nur einbauen, wenn es sich nachstellen lässt.
- Umgesetzt 4. Dezember 2026. `src/renderer/src/terminal-sizing.ts`: `terminalSizingFor(host)` gibt unter Windows `{ resizeIntervalMs: 100, layoutWaitMs: 100 }`, unter macOS `{}` (Unit-Test). `resizeThrottle` schickt nie eine leere Größe und nie zweimal dieselbe, auch nicht die beim Anhängen; mit Pause die erste sofort, danach höchstens eine je 100 ms, die letzte immer. `TerminalPane.vue` wartet unter Windows vor dem Anhängen höchstens 100 ms auf `document.fonts.ready` und ein Bild ohne Größenänderung, rechnet dann die Größe und hängt an; neue Größen gehen ab da durch die Bremse. Die Bremse beim Ziehen am Teiler (auf beiden Systemen) bleibt davor. Nach dem Verlust des WebGL-Kontexts läuft einmal `fit()`. Unter macOS: keine Pause, kein Warten; neue Größen gehen wie bisher sofort raus (xterm.js meldet ohnehin nur geänderte).
- Kein eigener Schutz gegen „erste Sekunde“: Die Größe beim Anhängen gilt als gesendet, eine gleiche geht nicht noch einmal raus; eine echte Änderung des Fensters schon.
- Geprüft mit echtem `claude` (Maschine 1, Aufzeichnung): neue Session, Anhängen, danach bis zum Ziehen 17 s lang kein `terminal:resize`. Zehn Sekunden Ändern der Fenstergröße per `MoveWindow` (272 Schritte, je 16 ms): `terminal:resize` je Sekunde 5, 9, 9, 9, 8, 9, 9, 9, 10, 7, 1, 1, also nie mehr als zehn. Danach, nach Maximieren und Wiederherstellen, stand das Bild in richtiger Breite. E2E: neuer Fall „behält die Größe des Terminals beim Umzug zwischen Kachel und Vollbild“ (Spalten und Zeilen gleich, hin und zurück); E2E 55 grün, 1 rot (der alte Diagnose-Fall).
- Nebenbei, zu Ticket 06: Die Stücke, die `claude attach` in der App schickt, sind jetzt ein Unit-Test für „das Bild steht“; die Regel hält. Unerklärt: In der Aufzeichnung stand bei `terminal:settled` `bytes: 53`, was zu keiner Summe der mitgeschnittenen Stücke passt. Nicht weiter verfolgt.
- Offen, darum bleibt der Status: Ziehen am Teiler mit echtem `claude` nicht geprüft (keine geteilte Ansicht im Test). Den Zustand im maximierten Fenster nur über das Bild danach gesehen.
- Echt geprüft in `terminal/16` (2026-12-04, `claude` 2.1.336): Maximieren, Wiederherstellen, Breite schrittweise ändern (per `SetWindowPos`), geteilte Ansicht, Teiler in beide Richtungen ziehen, in geteilter Ansicht maximieren und wiederherstellen. Nach jedem Schritt so lange Trennlinien von claude wie Zeilen im Terminal, also kein Bild in falscher Breite.
