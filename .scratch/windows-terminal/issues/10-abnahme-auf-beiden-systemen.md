# 10: Abnahme auf beiden Systemen

**What to build:** Ein Mensch prüft am Ende, dass Windows sich glatt anfühlt und macOS unverändert ist. Die Tickets 01 bis 09 wurden nur unter Windows gebaut und geprüft.

## Windows, mit echtem `claude`

1. Neue Session starten, per Schnellstart und über den Dialog. Die Ansicht baut sich in einem Rahmen auf (Ticket 06).
2. Umgebung mit mindestens fünf Sessions öffnen. Die App bleibt bedienbar, die Kacheln füllen sich der Reihe nach.
3. Zwischen Kachel und Vollbild wechseln, geteilte Ansicht, Teiler ziehen, Fenster am Rand ziehen, maximieren.
4. Tippen, Strg+V mit Text, mit mehreren Zeilen, mit Bild. Umschalt+Enter. Strg+C zum Abbrechen und zum Kopieren. Rechtsklick. AltGr-Zeichen.
5. Session beenden, App mit offenen Terminals beenden. Im Task-Manager bleibt nichts zurück.
6. Die gepackte App (`npm run build:win`), nicht nur `npm run dev`.
7. Bildschirm auf 125 % und 150 %.

## macOS

1. `npm run typecheck`, `npm test`, `npm run test:e2e` grün.
2. Dieselben Abläufe wie oben. Tastatur, Aussehen und Zeiten wie vor diesem Plan (Vergleich mit `main` vor dem ersten Ticket).
3. `git diff main -- src/main/platform/index.ts` und der macOS-Zweig in `terminal-look.ts`: keine Änderung am Verhalten.
4. Die neue Start-Ansicht (Ticket 06, gilt auf beiden Systemen) passt auch dort: ein Rahmen, kein Sprung, Schritte nur sichtbar, solange sie dauern.

**Blocked by:** 01, 02, 03, 04, 05, 06, 07, 08, 09

**Status:** ready-for-human

- [ ] Windows: alle sieben Punkte geprüft, Auffälligkeiten als neue Tickets angelegt
- [ ] macOS: Tests grün
- [ ] macOS: Abläufe geprüft, kein Unterschied zu vorher außer der Start-Ansicht
- [ ] Die Zielwerte aus `spec.md` Abschnitt 6 sind mit einer Aufzeichnung belegt

## Comments
