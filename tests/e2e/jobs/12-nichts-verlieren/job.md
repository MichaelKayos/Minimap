# Job 12: Nichts verlieren

> Wenn ich ein Fenster oder die App schließe, will ich, dass laufende Arbeit und ungespeicherte Änderungen erhalten bleiben.

`describe` je Use Case: `Nichts verlieren › <Use Case>`. Bestand und Herkunft der Fälle: testing/53, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht, die beendete Session „Startseite entwerfen“ (`…0003`) mit Transkript, die wartende Session „Navigation abstimmen“ (`…0001`) und die arbeitende „Dateiliste überarbeiten“ (`…0002`), beide mit Ort *Terminal*.

`ausgangslage.mjs` legt je Journey zusätzlich an und räumt in `afterEach` wieder weg:

- **Dateien** in Nordlicht (`fenster.txt`, `wechsel.txt`) und den leeren Ordner `andere-umgebung` neben Nordlicht (Use Case 1).
- **Sessions im Hintergrund** in `agents.json`: „Abschluss prüfen“ (`…0034`, `busy`) mit eigenem Transkript, eine eigene Session statt `…0002`, damit keine Session der Vorlage im Hintergrund liegt (Use Case 2, testarchitektur/75); „Rückgängig-Probe“ (`…0016`, `idle`) mit eigenem Transkript (Use Case 3). `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte) und löscht Transkript und Mitschriften `eingabe-<attachId>`.

## 1. Ungespeichertes beim Schließen

Datei: `ungespeichertes-beim-schliessen.e2e.mjs`

- **Auslöser:** Fenster schließen, Minimap beenden oder Umgebung wechseln, während eine Datei ungespeicherte Änderungen hat.
- **Ergebnis:** Die App fragt im Fenster „Speichern, Verwerfen, Abbrechen“. „Abbrechen“ lässt Fenster, App und Text stehen; „Verwerfen“ schließt das Fenster, die Datei bleibt, wie sie war.
- **Grenzen:** Schließen und Beenden aus dem Hauptprozess (`host.window.close`, `host.quit`), Zahl der Fenster, Dateisystem; im Abzweig die Ordnerauswahl des Systems und ein zweites Fenster.

### Journey: Die Rückfrage hält Fenster und App offen; „Verwerfen“ schließt, die Datei bleibt, wie sie war

1. Umgebung Nordlicht öffnen, Reiter „Dateien“, `fenster.txt` öffnen → Text `fenster`.
2. „!“ ans Ende tippen → Zeichen für Ungespeichertes.
3. Fenster schließen → Rückfrage „„fenster.txt“ hat ungespeicherte Änderungen.“
4. „Abbrechen“ → das Fenster bleibt, Text `fenster!`.
5. Minimap beenden → dieselbe Rückfrage.
6. „Abbrechen“ → die App bleibt offen, mit Zeichen für Ungespeichertes.
7. Datei › Startseite → zwei Fenster (so endet die App unter Windows nicht mit dem ersten).
8. Fenster der Umgebung schließen, „Verwerfen“ → nur die Startseite.
9. Datei auf der Platte → unverändert `fenster`.

### Journey (Abzweig): Beim Wechseln der Umgebung fragt das alte Fenster; „Verwerfen“ schließt es, die Datei bleibt

1. Umgebung Nordlicht öffnen, `wechsel.txt` öffnen → Text `wechsel`.
2. „!“ ans Ende tippen → Zeichen für Ungespeichertes.
3. Datei › Ordner öffnen …, `andere-umgebung` → das neue Fenster ist da, das alte fragt.
4. „Abbrechen“ → beide Fenster, Text `wechsel!`.
5. Noch einmal wechseln → die Rückfrage.
6. „Verwerfen“ → nur `andere-umgebung`.
7. Datei auf der Platte → unverändert `wechsel`.

## 2. Beenden, während Sessions laufen

Datei: `beenden-waehrend-sessions-laufen.e2e.mjs`

- **Auslöser:** Minimap beenden (Cmd+Q), während eine Session im Hintergrund arbeitet.
- **Ergebnis:** Die App fragt „Minimap beenden? 1 Session arbeitet noch.“; Esc schließt nur die Rückfrage, Fenster, Ansicht und Session bleiben.
- **Grenzen:** Beenden aus dem Hauptprozess (`host.quit`), `agents.json` (vom Hauptprozess gelesen), Tasten im Fenster, Zahl der Fenster.

### Journey: Esc schließt nur die Rückfrage; App, Leseansicht und Session bleiben

1. Umgebung Nordlicht öffnen, `…0002` arbeitet im Hintergrund → „Beendet“ bedienbar.
2. „Beendet“, „Startseite entwerfen“ öffnen → Leseansicht mit dem Verlauf.
3. Minimap beenden → Rückfrage „Minimap beenden? 1 Session arbeitet noch.“
4. Esc → die Rückfrage ist weg.
5. Die Leseansicht „Startseite entwerfen“ steht noch da.
6. Fenster → Nordlicht ist offen, die App läuft.

## 3. Eben beendete Session zurückholen

Datei: `beendete-session-zurueckholen.e2e.mjs`

- **Auslöser:** ■ auf der Kachel beendet eine Session; danach „Fortsetzen“ im Hinweis „Session beendet“.
- **Ergebnis:** Die Unterhaltung läuft wieder, ihr Terminal hängt neu an.
- **Grenzen:** `claude stop` und `claude --resume` (Hauptprozess, nachgebaut), `agents.json`, PTY (nachgebautes `attach`).

### Journey: „Fortsetzen“ im Hinweis hängt die eben beendete Session wieder an

1. Umgebung Nordlicht öffnen → die Kachel „Rückgängig-Probe“ hat ihr Terminal.
2. ■ auf der Kachel (wo die App vor dem Trennen nachfragt, bestätigt der Treiber: `confirmStopWhereAsked`) → „Session beendet“ im Stapel unten rechts; der Hauptprozess sieht sie ohne Ort (`nowhere`).
3. Maus auf den Hinweis → „Fortsetzen“ wählbar.
4. „Fortsetzen“ → der Hinweis ist weg.
5. Ohne Rückfrage zum geteilten Ordner (ADR 0024) → Mitschrift `eingabe-weiter16`: das Terminal der fortgesetzten Session hängt an.

## 4. Arbeitsstand über einen Neustart

Datei: `arbeitsstand-ueber-neustart.e2e.mjs` (M15, Ticket 53)

- **Auslöser:** Einen Arbeitsstand anlegen, einen Eintrag bestätigen, einen weiteren nur tippen; dann Minimap neu starten.
- **Ergebnis:** Der Stand steht in der Liste mit Zustand als Wort; der Editor zeigt den bestätigten Eintrag und den offenen Entwurf.
- **Grenzen:** Bestand der Arbeitsstände im Profil (`work-contexts.sqlite`, Hauptprozess), Neustart von Electron mit demselben Profil. Der Name trägt die Zeit des Laufs; der Bestand bleibt bis zum nächsten frischen Profil.

### Journey: Bestätigter Inhalt und offener Entwurf stehen nach dem Neustart wieder im Editor

1. Umgebung Nordlicht öffnen, Gehe zu › Arbeitsstände (ein Klick im Ribbon klappte einen gemerkten Bereich ein) → Bereich gewählt, Überschrift „Arbeitsstände“.
2. Plus „Arbeitsstand anlegen“, Namen eingeben, „Anlegen“ → der Editor mit dem Namen als Überschrift.
3. Abschnitt „Ziel und Beschreibung“ mit dem Stift öffnen, „Eintrag hinzufügen“ (ohne gewählte Vorlage: Feature-Entwicklung, Ticket 54), Text tippen → „Entwurf gesichert“.
4. „Bestätigen“ → „Bestätigt · Version 2“.
5. Noch einen Eintrag tippen, nicht bestätigen → „Entwurf gesichert“.
6. App neu starten, Nordlicht öffnen, Gehe zu › Arbeitsstände → der Stand steht in der Liste, mit „Aktiv“.
7. Den Stand öffnen → bestätigter Text und Entwurf sind da, der Zustand nennt den Entwurf.

## 5. Aufgaben eines Arbeitsstands

Datei: `arbeitsstand-aufgaben.e2e.mjs` (M15, Ticket 54, Clickdummy Weg 01, D42)

- **Auslöser:** Einen Arbeitsstand aus einer Vorlage anlegen und im rechten Bereich die erste Aufgabe mit Priorität anlegen; dann Minimap neu starten.
- **Ergebnis:** Ohne Aufgaben steht „Noch keine Aufgaben“ ohne Balken; danach stimmen Zähler, Balken und Priorität, auch nach dem Neustart.
- **Grenzen:** wie Use Case 4. Die Aufgabe ändert den bestätigten Inhalt sofort; kein Board-Ticket ist beteiligt.

### Journey: Die erste Aufgabe aus dem rechten Bereich zählt und bleibt über den Neustart

1. Nordlicht öffnen, Gehe zu › Arbeitsstände, „Arbeitsstand anlegen“, Namen, Vorlage „Bugfix“ und Ziel → Editor mit den Abschnitten der Vorlage.
2. Rechten Bereich öffnen → „Noch keine Aufgaben“, kein Balken.
3. „Aufgabe anlegen“, Beschreibung, Priorität P1, „Aufgabe anlegen“ → „0 von 1 erledigt“, Balken, „P1“.
4. Neu starten, den Stand öffnen → Zähler und Priorität stehen wieder rechts; das Ziel im Editor.

## 6. Fenster schließen, während eine Shell läuft

Datei: `schliessen-verbirgt-das-fenster.e2e.mjs`

- **Auslöser:** Das Fenster schließen, während in einer Shell ein Programm läuft, mit Tray (ADR 0025, app-rahmen/79).
- **Ergebnis:** Das Fenster wird verborgen, ohne Rückfrage; die Shell läuft weiter, „Zeigen“ im Tray holt das Fenster mit unverändertem Inhalt zurück. Beim ersten Verbergen kommt einmal ein ruhiger Hinweis. „Beenden“ im Tray geht durch die Rückfrage von heute.
- **Grenzen:** Schließen aus dem Hauptprozess (`host.window.close`), der Tray (`host.tray`, Ersatz über `MINIMAP_E2E_TRAY=1`), PTY der Shell, `settings.json` (`closeHintShown`), Zahl und Sichtbarkeit der Fenster.

Die Journey startet die App mit dem Ersatz des Trays neu und danach ohne ihn; ohne Tray schließt Schließen wie vorher (app-rahmen/81).

### Journey: Die Shell läuft im verborgenen Fenster weiter; „Beenden“ im Tray fragt wie heute

1. Umgebung Nordlicht öffnen, „Neues Terminal“ → Eingabezeile `fake$`.
2. `warten` tippen → das Programm läuft (`WARTEN`).
3. Fenster schließen → verborgen, ohne Rückfrage, dasselbe Fenster, der Tray nennt Nordlicht.
4. „Zeigen“ im Tray → das Fenster mit derselben Seite, das Programm läuft noch.
5. → einmal der Hinweis „Minimap läuft weiter.“, gemerkt in den Einstellungen.
6. ^C, dann wieder `warten` → die Shell nimmt Eingaben an.
7. Hinweis schließen, Fenster schließen, Linksklick auf den Tray → das Fenster, ohne Hinweis.
8. Fenster schließen, „Beenden“ im Tray → Rückfrage „… 1 Terminal wird geschlossen.“
9. „Abbrechen“ → die Rückfrage ist weg, alle Fenster bleiben.

## 7. Priorität von Pull Requests

- **Auslöser:** In der PR-Übersicht einen lokalen Entwurf vorziehen.
- **Ergebnis:** Das Projekt zeigt die neue Rangfolge auch nach dem Neustart.
- **Grenzen:** Zwei Markdown-Dateien im Projekt, IPC, Speicherung der Reihenfolge im Profil und Neustart von Electron.

### Journey: Der vorgezogene Pull Request bleibt nach dem Neustart auf Rang 1

1. Nordlicht mit zwei lokalen Entwürfen öffnen, „Gehe zu → Pull Requests“ wählen.
2. Die Exportvorschau vor den CSV-Export ziehen, ihre neue Rangzahl prüfen.
3. Neu starten und die Ränge beider PRs in der Übersicht erneut prüfen.

## 8. Beenden mit Sandbox-Projekten

Datei: `beenden-mit-sandbox-projekten.e2e.mjs` (sandbox-projekt/09, ADR 0048)

- **Auslöser:** Minimap beenden, während ein unverändertes und ein geändertes Sandbox-Projekt da sind.
- **Ergebnis:** Die Rückfrage nennt nur das geänderte, mit „Löschen“ gewählt; Esc löscht nichts, „Beenden“ löscht beide.
- **Grenzen:** Beenden aus dem Hauptprozess (`host.quit`), Ordner im Testprofil, Neustart von Electron. `git` ersetzt die Plattform des Testprofils: Nur `notiz.md` zählt als Änderung.

### Journey: Die Rückfrage nennt nur die geänderte Sandbox; nach „Beenden“ sind beide Ordner fort

1. Startseite, „Sandbox-Projekt“, dann im Umschalter noch eines; in das zweite `notiz.md` legen → beide Ordner sind da.
2. Minimap beenden → eine Zeile mit „1 Änderung“, „Löschen“ ist gewählt.
3. Esc → die Rückfrage ist weg, beide Fenster und Ordner bleiben.
4. Noch einmal beenden, „Beenden“ → beide Ordner sind fort, solange die App zu ist.

## 9. Whiteboard mit Ungespeichertem schließen

Datei: `whiteboard-schliessen.e2e.mjs` (app-whiteboards/05)

- **Auslöser:** Ein neues Whiteboard oder das Fenster schließen oder es im Editor öffnen, während darauf Ungespeichertes steht.
- **Ergebnis:** Die App fragt „Speichern, Verwerfen, Abbrechen“. „Abbrechen“ lässt Fenster und Zeichnung stehen; „Verwerfen“ schließt, die Datei hat den Stand vom letzten Speichern.
- **Grenzen:** Schließen aus dem Hauptprozess (`host.window.close`), Zahl der Fenster, `Whiteboards/Ablauf.canvas` in einem Ordner, den die App anlegt.

### Journey: Whiteboard und Fenster fragen; „Speichern“ schreibt in die Datei, „Verwerfen“ lässt sie, wie sie war

1. Umgebung Nordlicht öffnen, „Neues Whiteboard“ → die leere Fläche.
2. Einen Strich ziehen, „Whiteboard schließen“ → Rückfrage „Whiteboard speichern?“
3. „Abbrechen“ → die Zeichnung bleibt.
4. Strg+S, Name „Ablauf“ → „Gespeichert“, ein Strich in der Datei.
5. Noch ein Strich, Fenster schließen → dieselbe Rückfrage.
6. „Abbrechen“ → Fenster und beide Striche bleiben.
7. Startseite in einem zweiten Fenster → beide Fenster sind da.
8. Fenster der Umgebung schließen, „Verwerfen“ → nur die Startseite bleibt.
9. → die Datei hat einen Strich.

### Journey (Abzweig): „Im Editor öffnen“ speichert zuerst; danach zeigt der Editor dieselbe Zeichnung

Andere Grenze: Die Fläche übergibt die eben geschriebene Datei an den nachgeladenen Editor der Bibliothek, der sie selbst von der Platte liest.

1. Umgebung Nordlicht öffnen, „Neues Whiteboard“ → „Im Editor öffnen“ ist noch gesperrt.
2. Einen Strich ziehen, „Im Editor öffnen“ → der Dialog mit dem Namen.
3. Esc → die Zeichnung bleibt.
4. Noch einmal, Name „Entwurf“ → die Fläche ist zu, der Editor „Entwurf“ zeigt den Strich.
5. → `Whiteboards/Entwurf.canvas` hat einen Strich.

## 10. Whiteboard einer Seite über einen Neustart

Datei: `whiteboard-ueber-neustart.e2e.mjs` (app-whiteboards/06)

- **Auslöser:** Auf einer Seite der App zeichnen, speichern und Minimap neu starten.
- **Ergebnis:** Beim Einschalten auf derselben Seite sind Strich, Pfeil und Notiz wieder da; „Whiteboard öffnen“ führt von anderswo zu ihr.
- **Grenzen:** Neustart von Electron, die Datei unter `Whiteboards/` mit dem Namen der Seite.

### Journey: Nach dem Neustart steht es beim Einschalten wieder auf seiner Seite; „Whiteboard öffnen“ führt dorthin

1. Umgebung Nordlicht öffnen, Gehe zu › Feature Backlog, „Auf der App zeichnen“ → das Whiteboard über der App.
2. „Stift“, einen Strich ziehen, „Pfeil“, einen Pfeil ziehen → zwei Striche.
3. Doppelklick, „Hier weiter“ → „Nicht gespeichert“.
4. Strg+S → „Gespeichert“, ohne Dialog; die Datei trägt den Namen der Seite und die Notiz.
5. Neu starten, Gehe zu › Feature Backlog, einschalten → Strich, Pfeil und Notiz.
6. Gehe zu › Pull Requests → keine Zeichnung.
7. „Whiteboard öffnen“, die Seite suchen und wählen → wieder auf ihr, mit Strich, Pfeil und Notiz.
