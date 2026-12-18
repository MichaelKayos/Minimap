# Job 12: Nichts verlieren

> Wenn ich ein Fenster oder die App schließe, will ich, dass laufende Arbeit und ungespeicherte Änderungen erhalten bleiben.

`describe` je Use Case: `Nichts verlieren › <Use Case>`. Bestand und Herkunft der Fälle: testing/53, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht, die beendete Session „Startseite entwerfen“ (`…0003`) mit Transkript, die wartende Session „Navigation abstimmen“ (`…0001`) und die arbeitende „Dateiliste überarbeiten“ (`…0002`), beide mit Ort *Terminal*.

`ausgangslage.mjs` legt je Journey zusätzlich an und räumt in `afterEach` wieder weg:

- **Dateien** in Nordlicht (`fenster.txt`, `wechsel.txt`) und den leeren Ordner `andere-umgebung` neben Nordlicht (Use Case 1).
- **Sessions im Hintergrund** in `agents.json`: `…0002` als `busy` im Hintergrund statt im Terminal, ihr Eintrag aus der Vorlage weicht (Use Case 2); „Rückgängig-Probe“ (`…0016`, `idle`) mit eigenem Transkript (Use Case 3). `afterEach` schreibt `agents.json` der Vorlage zurück (aus `seedFixtures`, nicht von der Platte) und löscht Transkript und Mitschriften `eingabe-<attachId>`.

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

## 4. Fenster schließen, während eine Shell läuft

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
