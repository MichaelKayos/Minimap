# Terminals unter Windows und Linux im DOM

Seit dem 16. Dezember 2026 verwenden alle Plattformen den DOM-Zeichner von xterm.js. macOS behält Menlo. Windows und Linux verwenden weiterhin Cascadia Mono.

WebGL rundet die Breite einer Zelle auf ganze Bildpunkte, das DOM nicht. Mit Cascadia Mono 13 px ist eine Zelle mit WebGL 7,0 px breit, im DOM 7,619 px; bei gleicher Fläche sind das 123 gegen 113 Spalten. Chromium erlaubt 16 WebGL-Kontexte je Fenster und nimmt danach den ältesten weg. Die E2E mit zwanzig Sessions hat gezeigt: Drei Kacheln verlieren ihren Kontext, zeichnen danach im DOM und bekommen eine andere Spaltenzahl. Die PTY bekommt eine neue Größe, und Claude Code zeichnet die Session in anderer Breite neu. Solange zwei Zeichner im Spiel sind, lässt sich das nicht verhindern, nur verschieben.

Verworfen:
- WebGL nur für die ersten ~12 Terminals, die Spaltenzahl beim Wechsel festhalten: Die Kachel im DOM schnitte rechts rund 8 % ab, und es blieben zwei Zeichner.
- WebGL nur im Vollbild (Vorschlag aus Ticket 09): Jeder Umzug zwischen Kachel und Vollbild wechselte den Zeichner und damit die Spaltenzahl (Ticket 05).

Was es kostet: Der DOM-Zeichner ist bei viel schneller Ausgabe langsamer. Blockzeichen (das Logo von Claude Code) kommen aus der Schrift und zeigen feine Fugen; WebGL zeichnet sie selbst. Schärfe und die Zeichen `⏺ ✻ ⎿ ◻ ●` sind bei 100, 125, 150 und 200 % mit beiden Zeichnern gleich gut. Claude Code selbst schaltet in VS Code die GPU-Beschleunigung des Terminals ab.

Linien (Feinschliff 07, T13): Die Zelle bleibt im DOM bei 7,62 px und ist bei 125 % und 150 % keine ganze Zahl an Geräte-Pixeln. Die Linie über der Eingabe von Claude Code (`─`) hat trotzdem keine Lücke: Gemessen entlang der ganzen Linie im Vollbild war bei 100, 125 und 150 % kein Geräte-Pixel dunkler als 96 % des hellsten. Darum keine eigene Schriftgröße je Skalierung. Gemessen mit `--force-device-scale-factor` auf einer Anzeige mit 200 %, nicht mit umgestellter Windows-Skalierung; `│` und Rahmen von Dialogen in `claude` nicht eigens. Bilder: `.scratch/quality/assets/feinschliff/07-schrift/`.

Grundlage: Messungen in Ticket 09 (`.scratch/terminal/issues/11-schrift-und-kacheln.md`); entschieden am 4. Dezember 2026.

Am 12. Dezember 2026 wurde die Entscheidung auf Linux erweitert. Die [Messung in terminal/30](../../.scratch/terminal/issues/30-webgl-kontexte-linux-messen.md) hat unter xvfb und auf einer Intel-GPU gezeigt, dass bei zwanzig Terminals die vier ältesten Kacheln ihren WebGL-Kontext verlieren. Bei der nächsten Größenänderung erhielten ihre PTYs 248 Spalten, die übrigen 270. Mit Cascadia Mono und einem einzigen Zeichner hängt die Spaltenzahl von der verfügbaren Fläche ab.

Am 16. Dezember meldete Chromium im [macOS-Lauf von PR #84](https://github.com/MichaelKayos/Minimap/actions/runs/49769384321/job/153335913638) bei zwanzig Terminals mehrfach das Überschreiten des Kontextlimits. Der Test beobachtete einen tatsächlichen Kontextverlust. Er brach vor dem Vergleich der Spaltenzahlen ab. Die Zahl der verfügbaren Kontexte auf anderen Macs ist damit nicht bestimmt.

Auch auf macOS verwenden alle Kacheln und Vollbilder deshalb denselben DOM-Zeichner. Die bisherige Systemschrift bleibt erhalten. Der mögliche Nachteil bei schneller Ausgabe gilt auch dort. Der plattformübergreifende E2E-Fall prüft weiter den Kontextverlust und die PTY-Spaltenzahl vor und nach einer Größenänderung.

Im [Nachlauf auf macOS](https://github.com/MichaelKayos/Minimap/actions/runs/49775653998/job/153366575194) blieb der Kontextverlust aus. Bei 1244 × 800 zeigte die schmalste Kachel mit Menlo allerdings 79 Spalten. Die Vorschau unter macOS verwendet deshalb den Maßstab 0,625. Bei einer Mindestbreite von 428 px bleiben nach Rahmen, Innenabstand und linkem Versatz 394 px für 80 Zeichen. Die PTY und das Vollbild behalten ihre Maße. Bei Cascadia Mono bleibt der Maßstab 0,64.
