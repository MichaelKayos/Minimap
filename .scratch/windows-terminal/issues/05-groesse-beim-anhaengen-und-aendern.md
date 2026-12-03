# 05: Größe: richtig anhängen, ruhig ändern

**What to build:** `claude attach` zeichnet bei jeder Größenänderung den ganzen Bildschirm neu (rund 4 KB je Änderung, siehe [Recherche](../research.md)). Unter Windows soll die PTY darum so selten wie möglich eine neue Größe bekommen: gleich in der richtigen Größe anhängen, beim Ziehen am Fensterrand bremsen.

1. **In der richtigen Größe anhängen.** `TerminalPane.vue` hängt heute direkt nach `terminal.open` und `fit()` an. Steht das Layout da noch nicht (Schrift nicht geladen, Ziel noch nicht eingehängt, Start-Ansicht noch im Aufbau), folgt sofort eine zweite Größe. Vorgehen wie in herdr: höchstens 100 ms auf ein ruhiges Layout warten (`document.fonts.ready` und ein Bild ohne Änderung der Größe), dann anhängen. Danach in der ersten Sekunde keine Größenänderung, außer das Fenster ändert sich wirklich.
2. **Nur echte Änderungen.** Eine Größe geht nur an die PTY, wenn sich Spalten oder Zeilen ändern. Null-Größen und Terminals ohne Platz (im Parkbereich) schicken nichts.
3. **Beim Ziehen bremsen.** Heute gilt die Bremse von 100 ms nur beim Ziehen am Teiler (`store.dividerMoving`). Unter Windows gilt sie für jede Folge von Änderungen: die erste sofort, dann höchstens eine je 100 ms, die letzte immer. Der Wert kommt von der Plattform, unter macOS bleibt es beim heutigen Verhalten.
4. **Nach einem Wechsel des Zeichners passt es wieder.** Verliert ein Terminal seinen WebGL-Kontext, zeichnet xterm.js ohne WebGL mit etwas anderer Zellbreite. Danach läuft einmal `fit()`.
5. **Kachel und Vollbild haben dieselbe Größe.** Das gilt schon (`--terminal-frame-inset`). Ein Test hält fest, dass der Umzug zwischen Kachel und Vollbild keine Größenänderung auslöst.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `terminal:resize` zeigt nach dem Anhängen in der ersten Sekunde keine Änderung
- [ ] Zehn Sekunden Ziehen am Fensterrand: höchstens zehn Größenänderungen je Sekunde an die PTY, die letzte entspricht der Endgröße
- [ ] Unit-Test für die Bremse: erste sofort, Folge gebündelt, letzte kommt an, gleiche Größe geht nicht doppelt raus
- [ ] E2E: Umzug zwischen Kachel und Vollbild ändert die Spaltenzahl nicht
- [ ] Mit echtem `claude`: Fenster maximieren, verkleinern, am Rand ziehen, Teiler ziehen. Kein Bild in falscher Breite danach
- [ ] Unter macOS ändert sich nichts: Die Bremse ist dort aus, ein Unit-Test hält den Wert fest

## Comments

- VS Code bremst nur Spalten (100 ms) und schickt Zeilen sofort, weil dort der Umbruch der teure Teil ist. `claude attach` läuft im Alternativ-Bildschirm und zeichnet bei jeder Änderung neu. Darum hier beide.
- Claude Code hat offene Fehler zu falscher Breite nach Größenänderung (#80123, #110661). Bleibt nach diesem Ticket ein Bild in falscher Breite stehen, hilft laut den Berichten eine echte Größenänderung (eine Spalte weniger, dann wieder zurück). Nur einbauen, wenn es sich nachstellen lässt.
