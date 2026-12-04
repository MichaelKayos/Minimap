# Terminals unter Windows ohne WebGL

Unter Windows zeichnen alle Terminals mit dem DOM-Zeichner von xterm.js, nicht mit WebGL. Unter macOS bleibt WebGL.

WebGL rundet die Breite einer Zelle auf ganze Bildpunkte, das DOM nicht. Mit Cascadia Mono 13 px ist eine Zelle mit WebGL 7,0 px breit, im DOM 7,619 px; bei gleicher Fläche sind das 123 gegen 113 Spalten. Chromium erlaubt 16 WebGL-Kontexte je Fenster und nimmt danach den ältesten weg. Die E2E mit zwanzig Sessions hat gezeigt: Drei Kacheln verlieren ihren Kontext, zeichnen danach im DOM und bekommen eine andere Spaltenzahl. Die PTY bekommt eine neue Größe, und Claude Code zeichnet die Session in anderer Breite neu. Solange zwei Zeichner im Spiel sind, lässt sich das nicht verhindern, nur verschieben.

Verworfen:
- WebGL nur für die ersten ~12 Terminals, die Spaltenzahl beim Wechsel festhalten: Die Kachel im DOM schnitte rechts rund 8 % ab, und es blieben zwei Zeichner.
- WebGL nur im Vollbild (Vorschlag aus Ticket 09): Jeder Umzug zwischen Kachel und Vollbild wechselte den Zeichner und damit die Spaltenzahl (Ticket 05).

Was es kostet: Der DOM-Zeichner ist bei viel schneller Ausgabe langsamer. Blockzeichen (das Logo von Claude Code) kommen aus der Schrift und zeigen feine Fugen; WebGL zeichnet sie selbst. Schärfe und die Zeichen `⏺ ✻ ⎿ ◻ ●` sind bei 100, 125, 150 und 200 % mit beiden Zeichnern gleich gut. Claude Code selbst schaltet in VS Code die GPU-Beschleunigung des Terminals ab.

Linien (Feinschliff 07, T13): Die Zelle bleibt im DOM bei 7,62 px und ist bei 125 % und 150 % keine ganze Zahl an Geräte-Pixeln. Die Linie über der Eingabe von Claude Code (`─`) hat trotzdem keine Lücke: Gemessen entlang der ganzen Linie im Vollbild war bei 100, 125 und 150 % kein Geräte-Pixel dunkler als 96 % des hellsten. Darum keine eigene Schriftgröße je Skalierung. Gemessen mit `--force-device-scale-factor` auf einer Anzeige mit 200 %, nicht mit umgestellter Windows-Skalierung; `│` und Rahmen von Dialogen in `claude` nicht eigens. Bilder: `.scratch/feinschliff/assets/07-schrift/`.

Grundlage: Messungen in Ticket 09 (`.scratch/windows-terminal/issues/09-schrift-und-kacheln.md`); entschieden am 4. Dezember 2026.
