# 04: Suche nach Dateinamen

**Früher:** `session-app/35`

**What to build:** Mit Cmd+P oder der Lupe findet der Nutzer jede Datei der Umgebung über unscharfe Treffer. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 8.5.

**Blocked by:** 03 (Datei-Vorschau)

**Status:** resolved

- [x] Cmd+P (über den Baustein Plattform) und die Lupe öffnen die Suche
- [x] Unscharfe Treffer wie in VS Code, über die ganze Umgebung, ohne Ausnahmen
- [x] Bei gleichen Namen steht der Pfad dabei
- [x] Enter öffnet die Vorschau; im Baum wird die Datei aufgeklappt, markiert und sichtbar gescrollt
- [x] Keine Volltextsuche

## Comments

**Beim Bau entschieden** (in der Spezifikation, Abschnitt 8.5): Verhalten über Dialogen und im Terminal, Umgang mit Verweisen, Rangfolge, Obergrenzen (1 000 000 Dateien, 100 angezeigte Treffer, 10 s für den Sprung im Baum).

**Aufbau:** Der Hauptprozess liest nur Namen und schickt sie in Stücken (`src/main/explorer/file-list.ts`). Gesucht wird in einem Worker der Oberfläche (`src/renderer/src/search/`). Die Rangfolge in `fuzzy.ts` nutzt auch die Ordnersuche.

**Geprüft:** Unit-Tests für Dateiliste und Rangfolge, `npm run test:e2e` mit sechs neuen Fällen (unter Node 26), einmalig eine Messung in der Test-App mit 620 000 Dateien, dazu Code-Review (Standards und Spezifikation). Nicht geprüft: ein echter Tastendruck Cmd+P (der Test klickt den Menüeintrag und prüft dessen Kürzel), kalter Dateicache, eine Umgebung über der Obergrenze in der App (nur im Unit-Test mit kleiner Grenze) und die installierte, paketierte App.
