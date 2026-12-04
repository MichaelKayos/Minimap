# Canvas: Obsidian-Canvas-Dateien anzeigen und bearbeiten

Stand: 4. Dezember 2026. Status: Entwurf, wartet auf Freigabe.

## Absicht

Eine `.canvas`-Datei der Umgebung (JSON Canvas 1.0, auch mit den Erweiterungen
von Advanced Canvas `1.0-1.0`) öffnet sich in Minimap als Fläche, nicht als
JSON-Text. Man kann sie dort lesen **und** bearbeiten.

Warum, in den Worten des Nutzers: „sowohl als auch“. Gemeint sind zwei Fälle
mit gleichem Gewicht:

1. **Claude schreibt die Canvas** in einer Session: Man will sehen, was
   entsteht, während es entsteht.
2. **Man plant selbst** auf einer Canvas, neben den Sessions, und Claude liest
   oder ergänzt sie.

Daraus folgt: Die Datei kann sich jederzeit von außen ändern, auch während man
in ihr arbeitet. Beides muss sich vertragen.

## Ziele

- `.canvas` aus dem Datei-Baum öffnet die Canvas-Ansicht an der Stelle, an der
  sonst die Vorschau steht, auch in der geteilten Ansicht (Hälfte `primary` oder
  `secondary`).
- Darstellung aller Felder aus JSON Canvas 1.0 und der unten genannten Felder
  aus Advanced Canvas.
- Bearbeiten: Knoten anlegen (Text, Datei, Link, Gruppe), verschieben, Größe
  ändern, löschen, Text bearbeiten; Kanten ziehen, umhängen, löschen, Label
  setzen; Farbe und Stil setzen; Rückgängig und Wiederholen.
- **Automatisch speichern** (Entscheidung des Nutzers): etwa 0,5 s nach der
  letzten Änderung, kein Speichern-Knopf.
- **Zusammenführen pro `id`** (Entscheidung des Nutzers): Ändert sich die Datei
  von außen, während eigene Änderungen noch nicht geschrieben sind, werden beide
  Stände pro Knoten und Kante zusammengeführt (siehe unten).
- Änderungen von außen erscheinen ohne Zutun, ohne dass Zoom und Ausschnitt
  springen.
- Dateien, die Obsidian mit Advanced Canvas geschrieben hat, bleiben nach dem
  Speichern in Obsidian voll benutzbar.

## Nicht-Ziele (erste Version)

Vom Nutzer auf später verschoben:

- Portale (`portal`, `interdimensionalEdges`) – werden als gewöhnlicher
  Dateiknoten auf eine `.canvas` gezeigt, die Felder bleiben unangetastet.
- Präsentationsmodus (`metadata.startNode`) – das Feld bleibt erhalten.

Außerdem nicht in der ersten Version (Vorschlag, siehe „Entscheidungen des
Entwicklers“):

- Eigene Farben `"7"` und höher, CSS-Snippets für eigene Stil-Attribute.
- Echte Wegfindung `a-star`.
- Einbetten einzelner Knoten anderer Canvases, `canvas-edges` aus Frontmatter,
  PDF-Seiten.
- Bearbeiten mehrerer Canvases zugleich in einem Fenster über die zwei Hälften
  hinaus.

## Anti-Ziele (was ein Fehlschlag wäre, auch wenn es „funktioniert“)

- **Datenverlust beim Speichern.** Unbekannte Felder an Wurzel, `metadata`,
  Knoten, Kanten und `styleAttributes` müssen unverändert zurückgeschrieben
  werden. Eine Canvas, die Minimap nur öffnet und nicht ändert, wird nie
  geschrieben.
- **Claudes Änderungen still überschreiben.** Schreibt Claude zwischen einer
  eigenen Änderung und dem Speichern, darf das Speichern Claudes Stand nicht
  verwerfen.
- **Lärm im Diff.** Speichern nach einer kleinen Änderung erzeugt nur eine
  kleine Änderung in Git: gleiche Einrückung, gleiche Reihenfolge der Felder,
  gleiche Reihenfolge der Knoten.
- **Ausführen fremden Inhalts.** Der Inhalt ist nicht vertrauenswürdig, wie bei
  der heutigen Vorschau: kein `iframe` für Linkknoten, kein Skript aus Markdown,
  keine Bilder aus dem Netz.
- **Schreiben außerhalb der Umgebung.** Es gilt dieselbe Pfadprüfung wie beim
  Lesen (`resolveEntry`).

## Randbedingungen aus dem Projekt

- Electron + Vue 3 + Pinia, Renderer ohne Node. Eingaben an den Hauptprozess
  prüft valibot (ADR 0002). Neue Anfragen gehören in `src/shared/contract/`.
- Die Vorschau liest heute nur (`src/main/explorer/preview.ts`), liest Text nur
  bis `PREVIEW_TEXT_BYTES` (1 MiB) und sieht alle 500 ms per `stat` nach
  Änderungen (`preview-watch.ts`). Einen Schreibweg gibt es noch nicht.
- Alles, was ein Fenster im Hauptprozess belegt, hängt am Fenster-Bereich
  (`WindowScope`) und endet mit ihm.
- Sichtbarer Text auf Deutsch und Englisch über den eigenen Katalog
  (`src/shared/i18n/`, ADR 0005).
- Markdown-Darstellung samt Mermaid läuft im Arbeits-Thread
  (`preview/render.worker.ts`); das Ergebnis ist bereits bereinigtes HTML.
- Läuft auf macOS und Windows.

## Ansätze

| Ansatz | Vorteil | Nachteil |
|---|---|---|
| **Vue Flow** (`@vue-flow/core`, MIT, Vue 3) – **gewählt** | Verschieben, Zoom, Auswahl, Anschlüsse pro Seite, zIndex fertig; Knoten und Kanten als eigene Vue-Komponenten; Größe ändern über `@vue-flow/node-resizer`, Raster über `@vue-flow/background`, Übersicht über `@vue-flow/minimap` | Übersetzungsschicht zwischen Canvas-Modell und Vue-Flow-Modell nötig |
| Eigene Fläche aus SVG/DOM | Volle Kontrolle, keine Abhängigkeit | Zoom, Auswahl, Größe, Kanten ziehen, Tastatur selbst bauen: ein Vielfaches der Arbeit |
| `json-canvas-viewer` | Fertige Anzeige | Nur Anzeige, nicht für Vue, kennt Advanced Canvas nicht |

React-Bibliotheken (React Flow, tldraw, Excalidraw) scheiden aus: zwei
UI-Frameworks im Renderer.

Der Nutzer hat Vue Flow gewählt. Unabhängig davon wird das Dateiformat selbst
gebaut (valibot-Schema, Lesen, Schreiben, Zusammenführen) und ist von Vue Flow
getrennt. Die Wahl der Library bekommt eine ADR (`docs/adr/0009-…`).

## Entwurf

### Aufbau in Schichten

1. **Format** (`src/shared/canvas/`, ohne Oberfläche, ohne Node):
   - valibot-Schema für JSON Canvas 1.0 + Advanced Canvas 1.0-1.0. Locker beim
     Lesen: unbekannte Felder werden durchgereicht, unbekannte Werte bekannter
     Felder (etwa eine eigene `shape`) bleiben erhalten und werden wie der
     Standardwert gezeichnet.
   - `parseCanvas(text)` → Dokument oder Fehler mit Grund. Ungültiges JSON oder
     fehlende Pflichtfelder: Die Datei wird nur als Text gezeigt (heutige
     Vorschau) mit Hinweis, und nicht bearbeitet.
   - `serializeCanvas(doc, layout)` → Text **im Stil der gelesenen Datei**:
     `parseCanvas` erkennt Einrückung (Tabulator oder n Leerzeichen, oder
     einzeilig), Zeilenende und Zeilenende am Dateiende; `serializeCanvas`
     schreibt die ganze Datei neu mit genau diesem Stil. Feldreihenfolge wie
     gelesen, neue Felder in der Reihenfolge von Obsidian. Zahlen bleiben, wie
     sie gelesen wurden (auch Kommazahlen); nur was die App selbst setzt, wird
     ganzzahlig. Neue Dateien und Dateien ohne erkennbaren Stil: wie Obsidian
     (Tabulator, `\n`). Damit ergibt „lesen, nichts ändern, schreiben“ für jede
     Datei, die ein übliches `JSON.stringify` mit Einrückung erzeugt, dieselben
     Bytes.
   - Advanced-Felder in einer reinen JSON-Canvas-Datei: Die Stil-Leiste ist
     immer da. Setzt man darüber zum ersten Mal ein Advanced-Feld
     (`styleAttributes`, `zIndex`, `collapsed`, …), kommt
     `metadata: { version: "1.0-1.0" }` dazu. Für reine JSON-Canvas-Leser ist das
     ein unbekanntes Feld, das sie übergehen.
   - `mergeCanvas(base, mine, theirs)` → zusammengeführtes Dokument plus Liste der
     Konflikte (siehe unten).
2. **Hauptprozess** (`src/main/canvas/`):
   - Lesen über die vorhandene Vorschau-Logik, aber **ohne Abschneiden**. Eine
     Canvas über einer Obergrenze (Vorschlag: 20 MiB) wird nur gelesen, nicht
     bearbeitet.
   - Schreiben als **Vergleichen-und-Tauschen**: Die Oberfläche schickt den Stand,
     auf dem ihre Änderung beruht (Prüfsumme des zuletzt gelesenen Textes), und
     den neuen Text. Der Hauptprozess liest die Datei; stimmt die Prüfsumme, schreibt
     er (Datei daneben, dann umbenennen) und meldet die neue Prüfsumme; sonst
     meldet er den aktuellen Text zurück, und die Oberfläche führt zusammen und
     versucht es erneut.
   - Der vorhandene Wächter meldet Änderungen weiter. Ein Stand, den die App selbst
     geschrieben hat (gleiche Prüfsumme), löst kein Neuladen aus.
   - Dateiknoten: Die Oberfläche meldet, welche Dateien die Canvas gerade zeigt
     (nur sichtbare Knoten, höchstens etwa 50 je Canvas). Der Hauptprozess
     liefert deren Inhalt mit denselben Prüfungen wie die Vorschau (in der
     Umgebung, Größe, Text oder Bild) und **hält sie aktuell** wie die Vorschau
     (Nachsehen per `stat`, ein gemeinsamer Zeitgeber je Canvas, gebunden an den
     Fenster-Bereich). So sieht man auch, wenn Claude eine verknüpfte Notiz
     ändert.
3. **Oberfläche** (`src/renderer/src/canvas/`, `components/CanvasView.vue`):
   - Pinia-Store je offener Canvas: `base` (zuletzt gelesen), `mine` (aktueller
     Stand), Rückgängig-Stapel, Speicher-Zeitgeber.
   - Übersetzung Dokument ↔ Vue-Flow-Knoten und -Kanten. Gruppen bleiben flach
     (kein `parentNode`); wird eine Gruppe verschoben, verschiebt die App selbst,
     was beim Start des Ziehens vollständig in ihr lag (wie Obsidian).
   - `FilePreview.vue` entscheidet nach der Endung: `.canvas` zeigt `CanvasView`.
     Die Umschaltung „Quelltext“ bleibt wie bei Markdown.

### Zusammenführen pro `id`

Drei Stände: `base` (zuletzt gelesen und angezeigt), `mine` (mit eigenen,
noch nicht geschriebenen Änderungen), `theirs` (neu von der Platte).

- Pro Knoten und Kante, erkannt an `id`:
  - nur in einem Stand geändert, hinzugefügt oder gelöscht → diese Änderung gilt;
  - in beiden gleich geändert → gilt;
  - in beiden verschieden geändert → **Konflikt**: Feld für Feld zusammenführen;
    widersprechen sich dieselben Felder, gewinnt `theirs` (Claude), und die
    Oberfläche zeigt einen kurzen Hinweis „Änderung an <Knoten> wurde von außen
    überschrieben“, mit Rückgängig.
  - in einem gelöscht, im anderen geändert → die Änderung gewinnt, der Knoten
    bleibt.
- Kanten, deren `fromNode` oder `toNode` nach dem Zusammenführen fehlt, fallen
  weg.
- Reihenfolge der Knoten (= Zeichenreihenfolge ohne `zIndex`): die von `theirs`,
  neue eigene Knoten hinten an.
- `metadata` und unbekannte Wurzelfelder: Feld für Feld wie oben.
- Gibt es keine eigenen ungespeicherten Änderungen, wird `theirs` einfach
  übernommen.
- Eine Änderung, die gerade gezogen wird (Maus gedrückt), wird erst nach dem
  Loslassen zusammengeführt.
- Ein offenes Textfeld zählt wie Ziehen: Getippt wird nur im Feld, ins Dokument
  (und damit ins Speichern) kommt der Text erst beim Schließen des Felds oder nach
  2 s ohne Tippen. Eine Änderung von außen an genau diesem Knoten wartet, bis das
  Feld zu ist, und wird dann zusammengeführt; andere Knoten aktualisieren sich
  sofort. Ein Bearbeiten des Textfelds ist ein Schritt fürs Rückgängigmachen.

### Wenn die Datei nicht zusammenführbar ist

- **Ungültiges JSON beim Lesen von außen** (etwa halb geschrieben): Die Ansicht
  behält den letzten gültigen Stand, Speichern pausiert, ein Hinweis erscheint.
  Wird die Datei wieder gültig, geht es normal weiter (Zusammenführen mit
  `base` = letzter gültiger Stand). Ungültig beim **ersten** Öffnen: Textansicht
  mit Hinweis, wie oben.
- **Datei gelöscht oder umbenannt:** Die Ansicht bleibt mit eigenen Änderungen
  stehen, Speichern hört auf, ein Hinweis fragt: „Datei wurde gelöscht –
  wiederherstellen / schließen“. Die App legt die Datei nie von selbst wieder an.
- **Schreiben scheitert** (gesperrt, keine Rechte): Hinweis mit Grund, die
  Änderungen bleiben im Speicher, die App versucht es bei der nächsten Änderung
  oder über „Erneut versuchen“ wieder.
- Schließt man eine Canvas mit noch nicht geschriebenen Änderungen, wird sofort
  geschrieben; scheitert das, fragt die App, ob die Änderungen verworfen werden
  sollen.

### Darstellung

| Feld | Darstellung |
|---|---|
| Textknoten | Markdown über den vorhandenen Arbeits-Thread; Doppelklick öffnet ein Textfeld mit dem Quelltext |
| Dateiknoten `.md` | Inhalt als Markdown, `subpath` `#Überschrift` scrollt dorthin; `#^block` zeigt die ganze Datei |
| Dateiknoten Bild | Bild wie in der Vorschau |
| Dateiknoten sonst / fehlt / außerhalb | Karte mit Name und Grund, Klick öffnet wie im Datei-Baum |
| Linkknoten | Karte mit URL (und Host), Klick öffnet im Browser über den vorhandenen Weg für Links nach außen; kein `iframe` |
| Gruppe | Rahmen mit `label`; `background` nur aus der Umgebung, `cover`/`ratio`/`repeat`; `collapsed` zeigt nur die Kopfzeile und blendet Inhalt und ihre Kanten aus |
| `color` | Presets `"1"`–`"6"` mit eigenen Farbwerten für Hell und Dunkel; Hex direkt; `"7"`+ wie ohne Farbe |
| `styleAttributes.shape` | `rectangle`, `pill`, `diamond`, `parallelogram`, `circle`, `predefined-process`, `document`, `database` als SVG-Form hinter dem Inhalt |
| `styleAttributes.border` | `solid`, `dashed`, `dotted`, `invisible` |
| `styleAttributes.textAlign` | `left`, `center`, `right` |
| `zIndex` | Zeichenreihenfolge; ohne `zIndex` Reihenfolge im Array |
| `dynamicHeight` | Höhe folgt dem Inhalt; die gemessene Höhe wird nur gespeichert, wenn der Knoten ohnehin geändert wird |
| `ratio` | Beim Größe-Ändern bleibt das Seitenverhältnis |
| Kante `fromSide`/`toSide` | Anschluss an dieser Seite; fehlt die Seite (JSON Canvas erlaubt das), die nächstgelegene |
| `fromFloating`/`toFloating` | Seite jeweils neu als nächstgelegene berechnet |
| `fromEnd`/`toEnd` | `none` / `arrow` |
| `styleAttributes.path` | `solid`, `long-dashed`, `short-dashed`, `dotted` |
| `styleAttributes.arrow` | alle neun Spitzen als SVG-Marker |
| `styleAttributes.pathfindingMethod` | `bezier`, `direct`, `square`; `a-star` wird wie `square` gezeichnet |
| `label` (Kante) | Text in der Mitte der Kante |

### Bedienung

- Ziehen auf leerer Fläche verschiebt den Ausschnitt; Mausrad zoomt; Rahmen ziehen
  mit Umschalt wählt aus.
- Doppelklick auf leere Fläche legt einen Textknoten an. Eine kleine Leiste bietet:
  Text, Datei (Auswahl über die vorhandene Dateisuche), Link, Gruppe.
- Ausgewählter Knoten: Leiste mit Farbe, Form, Rahmen, Ausrichtung, Löschen.
  Ausgewählte Kante: Farbe, Pfad, Spitze, Enden, Wegfindung, Label, Richtung
  umdrehen, Löschen.
- Kante ziehen von einem der vier Anschlüsse eines Knotens.
- Tasten: Entf/Rücktaste löscht, Strg/⌘+Z und Umschalt+Strg/⌘+Z, Strg/⌘+A,
  Pfeiltasten verschieben; Esc wie in der Vorschau. Nur die aktive Hälfte reagiert.
- Ausschnitt und Zoom bleiben beim Neuladen von außen stehen; beim ersten Öffnen
  passt die ganze Canvas hinein.

### Rückgängig

Nur eigene Schritte. Ein Schritt, dessen Knoten inzwischen von außen geändert
wurde, wird beim Rückgängigmachen mit demselben Zusammenführen angewandt.

## Entscheidungen des Entwicklers (nicht mit dem Nutzer besprochen)

- Platz der Ansicht: dort, wo heute die Vorschau steht.
- Linkknoten ohne `iframe`, als Karte.
- `a-star` als `square` gezeichnet; Farben `"7"`+ als „ohne Farbe“.
- `metadata` wird nur geschrieben, wenn es schon in der Datei steht; eine reine
  JSON-Canvas-Datei bleibt rein.
- Konflikt im selben Feld: `theirs` gewinnt, mit Hinweis und Rückgängig.
- Vault-Wurzel für Pfade in Dateiknoten: der nächste Ordner mit `.obsidian` von
  der Canvas aufwärts bis zur Umgebung; gibt es keinen, die Umgebung.
- Obergrenze zum Bearbeiten 20 MiB.
- Schreiben im Stil der gelesenen Datei, Zahlen unverändert.
- Advanced-Feld in reiner JSON-Canvas-Datei ergänzt `metadata.version`.
- Dateiknoten aktualisieren sich live (sichtbare, höchstens ca. 50).
- Offenes Textfeld hält Änderungen von außen an diesem Knoten zurück.
- Ungültiges JSON von außen: letzten Stand behalten, Speichern pausieren;
  gelöschte Datei wird nie von selbst wieder angelegt.

## Dem Entwickler überlassen

- Genaue Komponenten- und Dateiaufteilung, Namen.
- Farbwerte der Presets, Aussehen von Leisten und Karten im Stil der App.
- Leistung bei vielen Knoten (etwa nur sichtbare Knoten darstellen lassen).
- Wie die Prüfsumme gebildet wird.

## Tests

- Format und Zusammenführen: Unit-Tests mit Beispiel-Canvases aus Obsidian mit
  und ohne Advanced Canvas, mit Tabulator, 2 Leerzeichen und einzeilig;
  „lesen, nichts ändern, schreiben“ ergibt Byte für Byte dieselbe Datei.
- Hauptprozess: Schreiben in der Umgebung, Ablehnen außerhalb, Verweise,
  Vergleichen-und-Tauschen bei gleichzeitiger Änderung.
- E2E am Ende: Canvas öffnen, Knoten verschieben, Datei von außen ändern,
  Ergebnis prüfen.

## Glossar

Neue Begriffe in `GLOSSARY.md`: **Canvas** (die Datei und ihre Ansicht),
**Zusammenführen** (wie oben).
