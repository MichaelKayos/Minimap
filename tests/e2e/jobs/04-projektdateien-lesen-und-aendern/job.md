# Job 04: Projektdateien lesen und ändern

> Wenn ich Code oder Specs prüfen will, will ich Dateien sehen und kleine Änderungen speichern, ohne fremde Änderungen zu überschreiben.

`describe` je Use Case: `Projektdateien lesen und ändern › <Use Case>`. Bestand und Herkunft der Fälle: testing/46, `## Comments`. Schutz ist kein eigener Job: Use Case 5 und 6 prüfen ihn beim Ansehen und Öffnen, die Links aus der Ausgabe einer Session prüft Job 03 (Use Case 8).

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit `README.md`, `docs/Konzept.md`, `src/navigation.ts` und `plan.canvas` (Knoten „Eins“, „Zwei“, „Drei“, keine Kanten).

`ausgangslage.mjs` legt je Journey zusätzlich an und räumt in `afterEach` auf:

- **Dateien der Journey** (`make`): angelegt vor `openProject()`, gelöscht in `afterEach`, auch Ordner (`track`). `plan.canvas` schreibt die Canvas-Journey in `afterEach` auf den Stand von Nordlicht zurück.
- **Ersatzteile des Hauptprozesses** (`mockShell`, `mockDialog`): Papierkorb, Browser, Standardprogramm, „Im Ordner zeigen“ und die Meldung des Systems; `afterEach` stellt sie zurück, ebenso das abgefangene Kontextmenü.
- **Fenster:** Ansicht (`host.viewport`) und Größe (`resizeContent`) stellt `afterEach` zurück.
- **Freigaben** (`releaseAfter`): Lauscher am Netz, eine offen gehaltene Datei unter `.minimap`.

Jede Journey öffnet den Ribbon „Dateien“ oder „Import & Sync“ selbst.

## 1. Datei ansehen

Datei: `datei-ansehen.e2e.mjs`

- **Auslöser:** Klick auf eine Datei im Explorer; eine Datei entsteht oder verschwindet von außen.
- **Ergebnis:** Die Vorschau zeigt Markdown gerendert oder als Quelltext, Code mit Farben; der Explorer folgt dem Ordner; kopiert wird ohne Zeilennummern.
- **Grenzen:** Dateiwächter, Vorschau aus dem Hauptprozess, Zwischenablage; in den Abzweigen die Größe des Fensters, Fokus und `inert` der Schublade, das Menü des Hauptprozesses.

### Journey: README und Code stehen in der Vorschau, neue Dateien erscheinen von selbst, kopiert wird ohne Zeilennummern

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“ → `README.md` im Explorer.
2. Ordner `docs` aufklappen → `Konzept.md`.
3. `Live-Notiz.md` entsteht von außen in `docs` → erscheint im Explorer.
4. `Live-Notiz.md` wird von außen gelöscht → verschwindet.
5. `README.md` öffnen → gerendert, Überschrift „Nordlicht“.
6. „Quelltext“ → `# Nordlicht`.
7. Esc → das Raster.
8. `src/navigation.ts` öffnen → ihr Text im Editor.
9. Ganze Vorschau kopieren → Zwischenablage: die Zeile, ohne Nummer.

### Journey (Abzweig): Breites Markdown füllt die Vorschau auch im schmalen Fenster, lange Tabellenzellen brechen um

1. Umgebung Nordlicht öffnen, `breit.md` mit Front Matter öffnen → Überschrift „Überschrift“.
2. Das Front Matter steht nicht als Fließtext da.
3. Artikel, Überschrift, Absatz, Liste und Code nutzen die ganze Breite.
4. Fenster schmal (650 px) → weiter die ganze Breite.
5. Die lange Zelle bricht um, nichts rollt waagerecht.

### Journey (Abzweig, Fokus im schmalen Fenster und Menü des Hauptprozesses): Im schmalen Fenster ist der Explorer eine Schublade: der Fokus bleibt in ihr und geht mit der Datei in die Vorschau

Übernommen von testing/54 (Fall 02-b aus dem alten Fall 02-umgebung-und-sessions).

1. Umgebung Nordlicht öffnen, Fenster schmal (650 px) → die Seitenleiste ist zu.
2. Seitenleiste öffnen → der Fokus im Explorer.
3. Den Fokus auf „Neue Session“ setzen → er bleibt im Explorer, der Rest ist inert.
4. **Datei › Datei suchen …** im Menü → das Suchfeld hat den Fokus.
5. Esc → die Suche ist zu, die Schublade bleibt offen.
6. `README.md` anklicken → die Schublade schließt, die Vorschau hat den Fokus.
7. Noch einmal öffnen und `README.md` anklicken → wieder die Vorschau mit dem Fokus.

## 2. Datei ändern und speichern

Datei: `datei-aendern-und-speichern.e2e.mjs`

- **Auslöser:** In der Vorschau tippen, „Datei › Speichern“ oder die Rückfrage beim Verlassen; die Datei ändert sich von außen.
- **Ergebnis:** Die Änderung steht in der Datei; eine Änderung von außen überschreibt die App nur nach Rückfrage.
- **Grenzen:** Menü des Hauptprozesses, Dateisystem (Schreiben), Dateiwächter.

### Journey: Die Änderung steht nach „Speichern“ in der Datei, auch über die Rückfrage beim Verlassen

1. Umgebung Nordlicht öffnen, `bearbeiten.ts` öffnen → ihr Text im Editor.
2. „// neu“ ans Ende tippen → `*` (ungespeicherte Änderungen).
3. „Datei › Speichern“ → kein `*`.
4. Die Datei hat die Änderung.
5. „!“ tippen → `*`.
6. Esc → Rückfrage „„bearbeiten.ts“ hat ungespeicherte Änderungen.“
7. „Speichern“ → das Raster.
8. Die Datei hat auch das „!“.

### Journey (Abzweig): Ohne * lädt die Datei still nach; mit * bleibt der eigene Text, und Speichern fragt vor dem Überschreiben

1. Umgebung Nordlicht öffnen, `stand.txt` (120 Zeilen) öffnen → ihr Text im Editor.
2. Text markieren, nach unten rollen → Auswahl 20–25, gerollt.
3. Die Datei ändert sich von außen → der neue Stand im Editor.
4. Auswahl und Scrollstand sind geblieben.
5. „ mein“ ans Ende tippen → `*`.
6. Die Datei ändert sich wieder von außen → Hinweis „Die Datei wurde außerhalb geändert.“
7. „Datei › Speichern“ → Rückfrage „„stand.txt“ wurde außerhalb geändert.“
8. „Überschreiben“ → kein `*`.
9. Die Datei hat den eigenen Text.

## 3. Canvas bearbeiten

Datei: `canvas-bearbeiten.e2e.mjs`

- **Auslöser:** In einer `.canvas` Knoten ziehen, per Doppelklick anlegen, vom Griff eine Kante ziehen; in der Whiteboard-Bibliothek ein Board anlegen, darauf zeichnen, es als Vorlage sichern; die Datei ändert sich von außen.
- **Ergebnis:** Jede Änderung steht in der Datei; eine Änderung von außen erscheint, ohne dass Knoten springen.
- **Grenzen:** Maus im Fenster, Dateisystem (Schreiben über den Hauptprozess), Dateiwächter.

### Journey: Verschobener Knoten, neuer Textknoten und Kante stehen in plan.canvas; eine Änderung von außen erscheint, ohne dass etwas springt

1. Umgebung Nordlicht öffnen, Fenster 1008 × 655, `plan.canvas` öffnen → Knoten „Drei“ steht still.
2. „Drei“ nach rechts oben ziehen → in der Datei weiter rechts.
3. Doppelklick auf die freie Fläche → Textfeld eines neuen Knotens mit Fokus.
4. „Neuer Knoten“, Esc → Datei: vier Knoten.
5. Vom rechten Griff an „Drei“ auf „Zwei“ ziehen → Datei: Kante `n3 → n2`.
6. Die Datei ändert sich von außen → Knoten „Von außen geändert“.
7. „Drei“ steht, wo er stand, auch in der Datei.

### Journey (Abzweig, Dateien der Whiteboard-Bibliothek): Ein Board der Bibliothek behält Gruppe und Strich; als Vorlage gesichert, beginnt ein neues Board mit demselben Strich

1. Umgebung Nordlicht öffnen, Ribbon „Whiteboards“ → Kachel „plan“.
2. „Neue Gruppe“, „Planung“ → in der Seitenleiste, ohne Board.
3. „Neues Whiteboard“, „Skizze“, die Gruppe steht schon da → der leere Editor, „Rückgängig“ gesperrt.
4. P, einen Strich ziehen → Datei: ein Strich.
5. M, den Strich mit Enter wählen, Pfeil rechts → Datei: 10 weiter rechts.
6. „Alle Whiteboards“ → Kachel „Skizze“ mit „Planung“.
7. Rechtsklick, „Als Vorlage sichern …“, „Ablauf“ → unter „Vorlagen“.
8. Rechtsklick, „Verwenden …“, „Zweite“ → der Editor mit dem Strich.
9. Beide Dateien haben denselben Strich.
10. Plus der Seitenleiste, Esc → der Fokus steht wieder auf dem Plus.
11. Plus der Seitenleiste, „Dritte“, P → der Stift ist an, ohne Klick auf die Fläche.

## 4. Dateien löschen

Datei: `dateien-loeschen.e2e.mjs`

- **Auslöser:** „Löschen …“ im Rechtsklick-Menü oder Entf (macOS: Cmd+Rückschritt) auf einer Auswahl im Explorer.
- **Ergebnis:** Nach der Rückfrage liegen die Einträge im Papierkorb, ihre Ansichten schließen sich; was nicht geht, sagt die App mit Grund.
- **Grenzen:** Kontextmenü des Systems, Papierkorb (im Abzweig ersetzt und scheiternd), Dateisystem, Probe des Datei-Ports.

### Journey: Gelöschte Einträge liegen im Papierkorb, die offene Ansicht schließt sich

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“ → `loeschen-1.txt` bis `-4.txt`.
2. Rechtsklick auf `loeschen-1.txt` → „Löschen …“ wählbar.
3. „Löschen …“ → Rückfrage „„loeschen-1.txt“ in den Papierkorb verschieben?“
4. „Löschen“ → der Eintrag ist weg.
5. Die Datei ist nicht mehr im Ordner.
6. `loeschen-2.txt` öffnen → ihr Text im Editor.
7. Mit der Kürzeltaste (Strg, macOS Cmd: `primaryKey`) auf `loeschen-3.txt` klicken → gewählt.
8. Taste zum Löschen (Entf, macOS Cmd+Rückschritt: `deleteKeys`) → Rückfrage „2 Einträge in den Papierkorb verschieben?“
9. „Löschen“ → die Vorschau von `loeschen-2.txt` ist zu.
10. Im Ordner nur noch `loeschen-4.txt`.

### Journey (Abzweig): Ohne Papierkorb fragt die App eigens; erst „Endgültig löschen“ löscht

1. Umgebung Nordlicht öffnen, der Papierkorb scheitert → `ohne-papierkorb.txt` im Explorer.
2. Rechtsklick, „Löschen …“ → Rückfrage.
3. „Löschen“ → „Kein Papierkorb verfügbar. Endgültig löschen?“, „Abbrechen“ vorgewählt.
4. „Abbrechen“ → keine Rückfrage mehr.
5. Die Datei ist noch da.
6. Noch einmal „Löschen …“, „Löschen“ → die zweite Frage.
7. „Endgültig löschen“ → der Eintrag ist weg.
8. Die Datei ist nicht mehr im Ordner.

### Journey (Abzweig): Was sich nicht löschen lässt, nennt ein Hinweis mit Grund; vor .minimap warnt die Rückfrage

1. Umgebung Nordlicht öffnen, `.minimap` ist festgehalten (`pinFolder`) → `.minimap` im Explorer.
2. Rechtsklick, „Löschen …“ → Rückfrage mit eigener Warnung zu „.minimap“.
3. „Abbrechen“ ist vorgewählt.
4. „Löschen“ → Hinweis „Ein Eintrag ließ sich nicht löschen.“
5. Der Hinweis nennt `.minimap` und den Grund des Datei-Ports, nicht `EACCES`.
6. `.minimap` ist noch da.

## 5. Fremde Inhalte ansehen

Datei: `fremde-inhalte-ansehen.e2e.mjs`

- **Auslöser:** Eine HTML-, Markdown- oder SVG-Datei aus dem Projekt öffnen, in der Seite einen Link klicken.
- **Ergebnis:** Die Datei erscheint, aber nichts darin erreicht App, Netz oder ein neues Fenster; ein Link geht erst nach „Im Browser öffnen“ an den Browser.
- **Grenzen:** Abgeschotteter Rahmen (eigenes Schema, CSP, Sandbox), Netz (Lauscher an 127.0.0.1), Browser des Systems (ersetzt), Navigation des Fensters, Prozess des Rahmens.

### Journey: Eine HTML-Datei läuft abgeschottet: nichts erreicht das Netz, Links gehen erst über die Leiste an den Browser

1. Umgebung Nordlicht öffnen, `Pruefseite.html` öffnen → „Skript lief“.
2. Der Befund der Seite → keine Brücke zur App, kein Netz, kein Speicher, kein Fenster.
3. Link nach außen → Leiste „Die Seite möchte … öffnen.“
4. „Schließen“ → die Leiste ist weg.
5. Link mit `target="_blank"` → die Leiste.
6. Sprung in der Seite, Link weiter unten → die Leiste nennt ihn.
7. Kein Lauscher erreicht, auch nicht über `preconnect`; nichts an den Browser.
8. „Im Browser öffnen“ → der Browser bekommt die Adresse.
9. „Quelltext“ → Code mit Farben.
10. „Gerendert“ → „Skript lief“.
11. Die Datei ändert sich → „Zweite Fassung“.

### Journey (Abzweig): Markdown und SVG führen nichts aus und holen nichts aus dem Netz; nur der Netzlink geht an den Browser

1. Umgebung Nordlicht öffnen, `Fremd.md` öffnen → `<script>` steht als Text da.
2. Kein Bild im Artikel.
3. „Dateilink“ → `README.md` im Feld, nichts geht an den Browser (lokale Ziele verlassen das Fenster nie, dateien/59).
4. `Fremd.md` wieder öffnen, „Ausweg“ (`../ausserhalb.md`) → `Fremd.md` bleibt stehen.
5. „Netzlink“ → nur er geht an den Browser.
6. Die Seite will selbst woandershin, die Datei ändert sich → „Danach noch verbunden“.
7. Das Fenster ist noch in der App.
8. `fremd.svg` öffnen → als Bild, 40 px breit.
9. Kein Skript lief, nichts kam aus dem Netz, ein Fenster.

### Journey (Abzweig): Eine Endlosschleife in einer HTML-Datei hält die App nicht auf

1. Umgebung Nordlicht öffnen, `Schleife.html` öffnen → der Rahmen ist da.
2. Das Skript im Rahmen hängt.
3. „Quelltext“ → Code mit Farben.
4. `README.md` öffnen → Überschrift „Nordlicht“.

## 6. Datei im Standardprogramm öffnen

Datei: `im-standardprogramm-oeffnen.e2e.mjs`

- **Auslöser:** „Im Standardprogramm öffnen“ im Rechtsklick-Menü auf einer Datei, die ein Programm starten kann.
- **Ergebnis:** Die App fragt; die Vorgabe zeigt die Datei nur im Ordner, erst „Öffnen“ startet sie.
- **Grenzen:** Kontextmenü und Meldung des Systems (Hauptprozess), Standardprogramm und Dateimanager (ersetzt).

### Journey: Eine .bat startet erst nach „Öffnen“; die Vorgabe zeigt sie nur im Ordner

1. Umgebung Nordlicht öffnen, Ribbon „Dateien“ → `start18.bat`.
2. Rechtsklick, „Im Standardprogramm öffnen“ → Rückfrage „„start18.bat“ kann ein Programm starten. Trotzdem öffnen?“, Vorgabe „Im Ordner zeigen“.
3. „Abbrechen“ → nichts startet, nichts wird gezeigt.
4. Noch einmal, die Vorgabe → im Ordner gezeigt, nicht gestartet.
5. Noch einmal, „Öffnen“ → erst jetzt gestartet.

## 7. Eine Datei in der Ansicht einer Erweiterung lesen

Datei: `eigene-ansicht-einer-erweiterung.e2e.mjs`

- **Auslöser:** Klick auf eine Datei, deren Endung eine Nutzer-Erweiterung als Inhaltsart belegt (`contributes.paneKinds`, erweiterungen/24); die Erweiterung geht aus oder an.
- **Ergebnis:** Das Feld zeigt die Datei in der Ansicht der Erweiterung; ihr Bündel lädt erst dann. Ist sie aus, öffnet die Datei als Text, wieder an in der Ansicht. Das Schließen eines sichtbaren Felds mit dem Hinweis als Wort prüft `tests/unit/renderer/src/plugins/pane-kinds-closing.node.test.ts`; hier verdecken die Einstellungen die Felder.
- **Grenzen:** Lader der Nutzer-Erweiterungen und Adresse `minimap-extension://` (Hauptprozess), `vue` vom Host; die Probe `fixtures/erweiterungen/ansicht-probe` liegt in den Nutzerdaten, `stand.count` in Nordlicht.

### Journey: `stand.count` steht in der Ansicht der Probe; abgeschaltet Text, wieder an die Ansicht

1. Die Probe in die Nutzerdaten, `stand.count` mit „Stand 7“ in Nordlicht; Umgebung Nordlicht öffnen, Ribbon „Dateien“.
2. `stand.count` öffnen → die Ansicht der Probe zeigt „stand.count: Stand 7“.
3. „Einstellungen“, „Erweiterungen“, „Ansicht-Probe“ abhaken → keine Ansicht der Probe mehr.
4. `stand.count` öffnen → ihr Text im Editor.
5. „Ansicht-Probe“ anhaken, `stand.count` öffnen → wieder die Ansicht der Probe.

## 8. Ordner importieren

Datei: `ordner-importieren.e2e.mjs`

- **Auslöser:** Im Ribbon „Import & Sync“ einen externen Ordner auswählen.
- **Ergebnis:** Die Vorschau warnt vor sensiblen Dateien. Der Verlauf ermöglicht nach Neustart die Rücknahme ohne Verlust lokaler Änderungen.
- **Grenzen:** Dateisystem, IPC, SQLite und App-Neustart. Dialog und Git-Antworten sind ersetzt. Der Test räumt Quelle, Ziel, Git-Antworten und den Importverlauf im isolierten Testprofil auf.

### Journey: Nach dem Neustart stellt Rückgängig das Original wieder her und bewahrt die lokale Änderung

1. Ordnerinhalt für `material` prüfen. `.env` bleibt abgewählt, das Protokoll ist als ignoriert gekennzeichnet.
2. Überschreiben wählen und das Ergebnis im Verlauf prüfen.
3. Eine neue Datei bearbeiten, Minimap neu starten und den Verlauf öffnen.
4. Rückgängig machen. Die frühere Fassung der überschriebenen Datei und die lokale Bearbeitung sind vorhanden, das Protokoll ist entfernt. Die Quelle bleibt unverändert.

## 9. Ein Diagramm als Story lesen

Datei: `diagramm-als-story-lesen.e2e.mjs`

- **Auslöser:** Klick auf eine Datei auf `.diagrams.json` im Explorer; die Datei ändert sich von außen; ein Beleg wird angeklickt; die Kern-Erweiterung „Diagramme“ geht aus oder an.
- **Ergebnis:** Das Feld zeigt die Schritte der Story mit Bild, ein Beleg öffnet seine Quelle an der Zeile. Ist die Erweiterung aus, öffnet die Datei als Text.
- **Grenzen:** Vorschau aus dem Hauptprozess, Dateiwächter, CSP des Fensters (Bild als `blob:`), Schalter der Erweiterungen.

### Journey: Eine Diagrammdatei zeigt ihre Schritte in Bildern, ein Beleg öffnet seine Zeile; abgeschaltet steht der Text da

1. `nordlicht.diagrams.json` und `beleg.ts` in Nordlicht, Umgebung öffnen → die Datei im Explorer.
2. Die Datei öffnen → Schritt 1 mit seinem Bild.
3. „Weiter“ → Schritt 2 mit seinem Bild.
4. Die Datei ändert sich von außen → die neue Überschrift, weiter Schritt 2.
5. „Belege“, die Stelle anklicken → die Quelle im Editor, die Schreibmarke in Zeile 40.
6. „Einstellungen“, „Erweiterungen“, „Diagramme“ abhaken → „aus“.
7. Die Datei öffnen → ihr Text im Editor, keine Story.
8. „Diagramme“ anhaken, die Datei öffnen → wieder Schritt 1 mit seinem Bild.
