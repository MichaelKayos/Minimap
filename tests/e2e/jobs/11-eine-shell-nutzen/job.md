# Job 11: Eine Shell nutzen

> Wenn ich selbst einen Befehl ausführen will, will ich eine Shell im Projekt öffnen.

`describe` je Use Case: `Eine Shell nutzen › <Use Case>`. Bestand und Herkunft der Fälle: testing/52, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit `README.md`, `docs` und `src`. Keine Shell; die Shell der E2E ist `tests/e2e/fixtures/fake-shell.cjs` (`pwd`, `env NAME`, `ticken`, `warten` mit echtem Kindprogramm, `exit [n]`).

`ausgangslage.mjs` legt zusätzlich an:

- **Ordner `Westlicht`** (nur Use Case 4) in `beforeAll`, für „Ordner öffnen …“. Er bleibt liegen, weil die Liste der zuletzt geöffneten Ordner im Profil ihn nennt.
- **Ende jeder Shell** in `afterEach`: ^C und `exit` an jede Shell des Fensters. Ein laufendes Programm ließe sonst das Schließen des Fensters im Rahmen `nordlicht()` fragen. Steht nach einer gescheiterten Journey noch eine Rückfrage offen, wählt `afterEach` vorher „Abbrechen“; sonst beendete der Rahmen mit ihr die App.
- **Zwischenablage** (nur Use Case 5): Die Journeys halten sie mit `holdClipboard` (tests/e2e/support/clipboard.mjs), eine Sperre gegen parallele Teile; am Ende des Falls steht ihr Text wieder wie vorher. Die Fenstergröße setzt `afterEach` immer zurück.

Jede Journey wählt den Reiter „Dateien“ selbst: Im Reiter „Sessions“ hieße auch das Plus der Gruppe „Terminals“ „Neues Terminal“.

## 1. Shell öffnen

Datei: `shell-oeffnen.e2e.mjs`

- **Auslöser:** „Neues Terminal“ auf der Karte „Neue Session“, oder „Terminal hier öffnen“ im Rechtsklick-Menü eines Ordners.
- **Ergebnis:** Eine Shell im Vollbild, die Tastatur in ihr, im gewählten Ordner; ihre Kachel steht im Raster.
- **Grenzen:** IPC, PTY der Shell (Ordner und Umgebung aus dem Hauptprozess), Fokus; im Abzweig das Kontextmenü des Systems.

### Journey: „Neues Terminal“ öffnet eine Shell im Projektordner mit der Tastatur darin, ihre Kachel steht im Raster

1. Umgebung Nordlicht öffnen, Reiter „Dateien“ → „Neues Terminal“ ist bedienbar.
2. „Neues Terminal“ → Kopfzeile „Terminal · Nordlicht“.
3. Die Shell meldet sich (`fake$`) → die Tastatur ist in der Shell.
4. `pwd`, Enter → der Projektordner im Puffer.
5. `env TERM`, `env CLAUDECODE` → `TERM=xterm-256color`, `CLAUDECODE=(leer)`. README-Bild `shell-vollbild`.
6. Zurück zum Raster → Kachel „Terminal · Nordlicht“.
7. Die Kachel → „offen“ und ihr Terminal. README-Bild `shell-kachel`.
8. Kachel öffnen → die Tastatur ist in der Shell.
9. Hauptprozess → hält genau eine Shell.

### Journey (Abzweig, Kontextmenü): „Terminal hier öffnen“ am Ordner src startet die Shell in src

1. Umgebung Nordlicht öffnen, Reiter „Dateien“ → Ordner `src` im Explorer.
2. Rechtsklick auf `src` → Menü mit „Terminal hier öffnen“, wählbar.
3. Eintrag wählen → Kopfzeile „Terminal · src“.
4. Die Shell meldet sich → die Tastatur ist in der Shell.
5. `pwd`, Enter → `<Projekt>/src` im Puffer.

## 2. Shell beenden

Datei: `shell-beenden.e2e.mjs`

- **Auslöser:** ✕ „Feld schließen“, „Terminal schließen“ im Menü „Weitere Aktionen“, oder `exit [n]` in der Shell.
- **Ergebnis:** ✕ schließt nur das Feld, die Shell bleibt „offen“. „Terminal schließen“ und `exit` (Code 0) nehmen Kachel und Feld mit, der Hauptprozess hält die Shell nicht mehr. Ein anderer Code lässt sie mit „beendet (Code n)“ und „Neu öffnen“ stehen.
- **Grenzen:** PTY (Ende mit Code), Prozessbaum (kein laufendes Programm, keine Rückfrage), IPC zum Hauptprozess.

### Journey: ✕ schließt nur das Feld, „Terminal schließen“ beendet die Shell

1. Umgebung Nordlicht öffnen, „Neues Terminal“ → Kopfzeile „Terminal · Nordlicht“.
2. ✕ „Feld schließen“ → der lose Tab zeigt das Raster, die Kachel trägt „offen“; die Shell läuft weiter.
3. Kachel öffnen → die Tastatur ist in der Shell.
4. „Weitere Aktionen“ → Menü mit „Terminal schließen“.
5. „Terminal schließen“ → ohne Rückfrage; Kachel und Feld sind weg.
6. Hauptprozess → hält keine Shell mehr.

### Journey (Abzweig, Ende der PTY): `exit 3` lässt die Shell „beendet (Code 3)“ stehen, „Neu öffnen“ startet eine neue, `exit` nimmt sie mit

1. Umgebung Nordlicht öffnen, „Neues Terminal“ → der Hauptprozess hält eine offene Shell.
2. `exit 3`, Enter → Kopfzeile „beendet (Code 3)“.
3. Puffer → die letzte Ausgabe bleibt lesbar.
4. „Neu öffnen“ → Kopfzeile „offen“.
5. Hauptprozess → genau eine offene Shell, nicht die alte.
6. Ins Terminal klicken, `exit`, Enter → Kachel und Feld sind weg.
7. Hauptprozess → hält keine Shell mehr.

## 3. Shell übersteht das Neuladen

Datei: `shell-uebersteht-das-neuladen.e2e.mjs`

- **Auslöser:** Neuladen des Fensters, während in der Shell Programme laufen.
- **Ergebnis:** Die Shell läuft weiter, ohne Rückfrage; die neue Seite zeigt sie wieder vorn mit Namen und Ausgabe von vorher und von währenddessen, das Raster ihre Kachel, ohne zweiten Prozess. Eine neue Shell bekommt eine eigene Nummer.
- **Grenzen:** Neuladen (Bereich des Fensters im Hauptprozess), PTY ohne Fenster, Fensterlayout (gekürzter Name).

### Journey: Die benannte Shell läuft durch das Neuladen weiter, ohne Rückfrage und ohne Lücke in der Ausgabe

1. Umgebung Nordlicht öffnen, „Neues Terminal“ → die Tastatur ist in der Shell.
2. „Weitere Aktionen“ › „Terminal umbenennen“ → Feld „Terminalname“ mit der Tastatur.
3. Langen Namen eintragen, „Umbenennen“ → Kopfzeile mit dem Namen.
4. `warten` und `ticken` → `tick n` im Puffer.
5. Neu laden → das Terminal steht wieder vorn im losen Tab, Kopfzeile mit dem Namen (die Tabs kommen wieder, app-rahmen/95).
6. Puffer → die Ausgabe von vorher, das Programm schreibt weiter, keine Zeile fehlt.
7. → keine Rückfrage zum laufenden Programm.
8. Zurück zum Raster → Kachel mit dem Namen; der Name gekürzt vor „Terminal umbenennen“ und ✕, in einer Reihe.
9. Kachel öffnen → die Tastatur ist in der Shell.
10. Strg+C → `WARTEN ENDE`, sobald der Kindprozess geschlossen ist.
11. Noch einmal Strg+C → `TICKEN ENDE`.
12. Zurück zum Raster, „Neues Terminal“ → Hauptprozess: die alte Shell und eine neue mit dem Vorsatz der neuen Seite (`…-1`).

## 4. Laufendes Programm nicht verlieren

Datei: `laufendes-programm-nicht-verlieren.e2e.mjs`

- **Auslöser:** Minimap beenden, Fenster schließen (auch Mod+W am letzten Tab) oder die Umgebung wechseln, während in einer Shell ein Programm läuft.
- **Ergebnis:** Eine Rückfrage nennt das Terminal, bevor etwas endet; „Abbrechen“ lässt Fenster und Programm; beim Wechsel fragt sie, bevor das neue Fenster öffnet. Ohne laufendes Programm fragt nichts.
- **Grenzen:** Prozessbaum (echtes Kindprogramm), Beenden der App, Schließen des Fensters, Ordnerwahl des Systems, neues Fenster.

### Journey: Beenden nennt das Terminal mit laufendem Programm; „Abbrechen“ lässt Fenster und Programm

1. Umgebung Nordlicht öffnen, „Neues Terminal“, `warten` → `WARTEN` im Puffer.
2. Minimap beenden → Rückfrage „… 1 Terminal wird geschlossen.“
3. → Fokus auf „Abbrechen“.
4. „Abbrechen“ → Rückfrage weg, das Fenster Nordlicht bleibt.
5. Strg+C in der Shell → `WARTEN ENDE`: das Programm lief noch.

### Journey (Abzweig, Schließen des Fensters): Schließen des Fensters fragt; „Abbrechen“ lässt Fenster und Programm

1. Umgebung Nordlicht öffnen, „Neues Terminal“, `warten` → `WARTEN` im Puffer.
2. Fenster schließen → Rückfrage „Fenster schließen? 1 Terminal wird geschlossen.“
3. „Abbrechen“ → Rückfrage weg, das Fenster bleibt.
4. Strg+C in der Shell → `WARTEN ENDE`.

### Journey (Abzweig, Mod+W): Mod+W schließt erst den Tab; am letzten fragt es wie das Schließen des Fensters

1. Umgebung Nordlicht öffnen, „Neues Terminal“, `warten` → `WARTEN` im Puffer, ein Tab.
2. „Gehe zu › Neuer Workspace-Tab“, dann „Gehe zu › Tab schließen“ (Mod+W) → zwei Tabs, dann wieder einer, keine Rückfrage (app-rahmen/98).
3. Mod+W am letzten Tab → Rückfrage „Fenster schließen? 1 Terminal wird geschlossen.“
4. „Abbrechen“ → Rückfrage weg, das Fenster bleibt.
5. In die Shell, Strg+C → `WARTEN ENDE`.

### Journey (Abzweig, Ordnerwahl und neues Fenster): Ein Wechsel der Umgebung fragt vor dem Öffnen nur mit laufendem Programm; „Fenster schließen“ öffnet ohne zweite Frage

1. Umgebung Nordlicht öffnen, „Neues Terminal“, `warten` → `WARTEN` im Puffer.
2. Datei › Ordner öffnen …, `Westlicht` wählen → Rückfrage „Fenster schließen? 1 Terminal wird geschlossen.“
3. → noch kein zweites Fenster.
4. „Abbrechen“ → die Tastatur ist wieder in der Shell, nichts öffnet sich.
5. Noch einmal `Westlicht` wählen → die Rückfrage.
6. „Fenster schließen“ → Westlicht offen, Nordlicht geschlossen, keine zweite Frage (auch keine des Systems).
7. In Westlicht „Neues Terminal“ → eine Shell ohne Programm.
8. Datei › Ordner öffnen …, Nordlicht wählen → ohne Rückfrage, auch keine des Systems: Nordlicht offen, Westlicht geschlossen.

## 5. Ausgabe der Shell nutzen

Datei: `ausgabe-der-shell-nutzen.e2e.mjs` (Fälle übernommen von testing/45)

- **Auslöser:** In der Ausgabe zurückscrollen, eine Zeile auswählen und kopieren; einen Link in der Ausgabe klicken.
- **Ergebnis:** Weitere Ausgabe zieht nicht ans Ende; die umgebrochene Zeile kommt ganz in die Zwischenablage. Ein Web-Link öffnet im Browser, ein Dateipfad bleibt Text.
- **Grenzen:** Fenstergröße, Zwischenablage des Systems; im Abzweig der Browser (`openExternal` im Hauptprozess).

### Journey: Lange Ausgabe bleibt in der Shell beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage

1. Umgebung Nordlicht öffnen, „Neues Terminal“ (Fenster 1030 × 800) → die Tastatur ist in der Shell.
2. Lange Ausgabe mit Unicode, zu „Anker 1120“ scrollen → der Anker steht oben.
3. Weitere Ausgabe → der Anker bleibt oben.
4. Fenster breiter und wieder schmal → der Anker höchstens zwei Zeilen daneben.
5. Die umgebrochene Zeile auswählen → über mehrere Zeilen, ganz.
6. Kopieren (`copyTerminalSelection`) → die Zeile unverändert in der Zwischenablage.

### Journey (Abzweig, Browser): Ein Web-Link öffnet im Browser, ein Dateipfad bleibt Text

1. Umgebung Nordlicht öffnen, „Neues Terminal“ → die Tastatur ist in der Shell.
2. Ausgabe mit `https://example.invalid/shell` und `src/navigation.ts` → beide im sichtbaren Puffer.
3. Über die Adresse fahren → Handzeiger.
4. Klicken → der Browser bekommt die Adresse.
5. Über den Pfad fahren, klicken → kein Handzeiger.
6. Noch einmal die Adresse klicken → der Browser bekommt sie ein zweites Mal.
7. → keine Vorschau: der Pfad öffnete keine Datei.
