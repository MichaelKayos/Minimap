# Whiteboards · Ein gemeinsames System

Grundlage: [App Whiteboards](../../app-whiteboards/specs/praesentation.md) (PR 338, seit 24. Dezember 2026 in `main`) und dieses Epic (PR 79). Der Nutzer hat den Vorschlag am 24. Dezember 2026 bestätigt. Wo dieser Plan den Specs von Bibliothek, Canvas oder Vorlagen widerspricht, gilt dieser Plan.

## Leitgedanke

Ein Whiteboard ist immer eine `.canvas`. Es gibt zwei Arten, daran zu arbeiten: schnell über der App (App Whiteboards) oder gründlich im Editor (Canvas). Beide lesen und schreiben dieselben Dateien und zeigen denselben Inhalt.

## Entscheidungen

1. **Ablage:** Projekt-Boards liegen am Speicherort aus `ENVIRONMENT.md` (Feld `whiteboards`, Standard `Whiteboards/`). Unter `.minimap/whiteboards/` stehen nur der Index und die Vorlagen. Die Bibliothek findet weiter jede `.canvas` des Projekts, auch früher unter `.minimap/whiteboards/` angelegte, und verschiebt nichts. Persönliche Boards bleiben im Profil. Ersetzt in Bibliothek 7 den Ort neuer Projekt-Boards. · Nutzer
2. **Format:** ein gemeinsames Format für Striche, Haftnotizen und Seite unter `src/shared/whiteboard/`. Werkzeuge der Striche: `pen`, `arrow`, `brush`, `marker`, mit Farbe, Dicke, Deckkraft und Spitze. Beide Arten zeigen alle Werkzeuge an, auch die, mit denen sie selbst nicht zeichnen. · Nutzer
3. **Lesen und Speichern:** ein Dateimodul für das Format und die Prüfung auf fremde Änderungen, statt zwei Wegen nebeneinander. · Nutzer
4. **Öffnen:** eine gemeinsame Liste. „Whiteboard öffnen“ bleibt als Schnellzugriff, die Bibliothek zeigt dieselben Dateien mit Vorschau. · Nutzer
5. **Anlegen:** die leere Fläche aus der Titelzeile und der Erstellen-Dialog mit Gruppe und Vorlage bleiben beide. Auf der Fläche führt „Im Editor öffnen“ zum gespeicherten Board. · Nutzer
6. **Abschaltbar:** Bibliothek, Vorlagen und Editor gehören zur Kern-Erweiterung `canvas`. Das schnelle Zeichnen bleibt im Kern und funktioniert auch, wenn die Erweiterung aus ist oder fehlt; „Im Editor öffnen“ fehlt dann. · Nutzer
7. **Umfang:** PR 79 liefert zuerst die 14 gebauten Tickets (Bibliothek 02–08, Canvas 01–04 und 07, Vorlagen 01 und 02). Canvas 18, Vorlagen 05 und alle übrigen folgen in eigenen PRs. · Nutzer

## Folge aus 3 und 6

Weil die Bibliothek abschaltbar ist, bekommt sie einen eigenen Bereich des Vertrags in der Erweiterung (`whiteboardLibrary`). Der Bereich `whiteboards` des schnellen Zeichnens bleibt im Kern. Gemeinsam sind Format, Prüfung und Schreiben, nicht der Kanal.

## Regeln für Schritt 2

Abgeleitet aus den Entscheidungen 1 bis 3 und 6, am Code geprüft. Alles Gemeinsame liegt im Kern (`src/shared/whiteboard/`, `src/main/whiteboards/`), die Erweiterung importiert es; der Kern kennt die Erweiterung nicht.

- **Was ein Whiteboard ist:** jede `.canvas` mit lesbarem JSON-Canvas, auch ohne `metadata.minimap`. Ein leeres Board aus der Bibliothek und ein im Editor geleertes lassen sich also auch schnell öffnen. Eine neuere Fassung bleibt geschützt.
- **Fassung:** `metadata.minimap.version` bleibt 1, mit einer einzigen Konstante.
- **Striche:** ein Schema mit `pen`, `arrow`, `brush`, `marker`; Farbe, Dicke, Deckkraft und Spitze sind optional mit Vorgabe. Ein Strich hat mindestens einen Punkt. Als Farbe gelten beim Zeichnen nur Hexwerte, sonst die Vorgabe; der Wert in der Datei bleibt stehen.
- **Nichts geht verloren:** Wer speichert, ändert nur, was er selbst geändert hat. Ein Strich, den die andere Art gezeichnet hat, bleibt samt Stil und unbekannten Feldern unverändert.
- **Außen geändert:** Das schnelle Speichern führt drei Stände zusammen wie der Editor (`src/shared/whiteboard/merge.ts`): den zuletzt gelesenen oder geschriebenen, die Fläche und die Datei. Gelöscht wird nur, was in der Grundlage stand; hat die andere Seite es geändert, bleibt es. Gefragt wird nur, wenn beide dasselbe Feld derselben Notiz geändert haben, „Überschreiben“ gilt dann nur dafür, oder wenn die Datei gelöscht oder unlesbar ist. Danach zeigt die Fläche den gemeinsamen Stand, und „Rückgängig“ beginnt neu.
- **Seite:** `metadata.minimap.page` bindet ein Board an seine Seite oder Session und gehört nur dem Original. Beim Kopieren, beim Übertragen zwischen den Bereichen (auch beim Verschieben) und bei Vorlagen geht sie nie mit.
- **Zeichnen:** eine gemeinsame Geometrie für alle Werkzeuge, auch für Punkt und Pfeilspitze.
- **Ablage:** Anlegen, Anlegen aus Vorlage und Übertragen ins Projekt nehmen den Speicherort aus `ENVIRONMENT.md`. Lässt er sich nicht lesen, scheitert das Anlegen mit Grund, statt woanders abzulegen. Für Namen gilt eine Regel.
- **Nachweis:** Tests in beide Richtungen mit allen Werkzeugen und fremden Einträgen, dazu die Probe „Entfernen“ der Canvas.

## Grenzen

- Das schnelle Zeichnen zeigt Striche und Haftnotizen. Karten, Dateien, Gruppen und Kanten zeigt nur der Editor; beim schnellen Speichern bleiben sie erhalten. Die Leiste nennt die Zahl dieser Knoten („5 Karten“); Kanten zählt sie nicht.
- „Im Editor öffnen“ gibt es nur auf der leeren Fläche. Es speichert vorher und schließt die Fläche erst, wenn das Dokument lesbar im Editor steht; bis dahin nimmt sie nichts an. Kann der Editor die Datei nicht zeigen, bleibt die Fläche mit dem Grund und gilt als ungespeichert. Ein leeres Board ohne Datei hat nichts zu öffnen, der Knopf ist dann gesperrt.
- „Whiteboard öffnen“ zeigt dieselben Projektdateien wie die Bibliothek, mit deren Suche und Grenzen; stößt sie an eine, steht in beiden „Liste gekürzt“. Den Ordner nennt eine Zeile nur, wenn die Datei nicht am Speicherort liegt; der Ordner der Vorlagen fehlt. Liegt der Speicherort selbst in ihm, zeigt die Schnellliste dort alles, die Bibliothek nimmt eingetragene Vorlagen aus: Den Index kennt nur sie.
- Beim Seitenwechsel sucht die App das Whiteboard einer Seite weiter nur am Speicherort. Ein von anderswo geöffnetes bleibt in seiner Datei; nach einem Neustart erscheint es nicht von selbst.
- Lässt sich der Speicherort nicht lesen, nennt „Whiteboard öffnen“ den Grund, die Bibliothek zeigt weiter, was sie findet. Schreibt `ENVIRONMENT.md` den Ordner anders groß oder klein als die Platte, gilt die Platte. Ob zwei Pfade dieselbe Datei meinen, entscheidet überall `path-match.ts`: ohne Groß und klein und ohne die Zerlegung von Umlauten.
- Kachel und Seitenleiste nennen den Ordner nur, wenn zwei Boards des Bereichs gleich heißen.
- Ein neues Board der Bibliothek (leer, aus einer Vorlage, übertragen) beginnt ohne Reste eines gelöschten am selben Pfad: Indexeintrag, Anheftung und Platz fallen weg. Eines des schnellen Zeichnens übernimmt sie, denn der Kern kennt den Index nicht.
- Schreibt das schnelle Zeichnen ein Board, das die geladene Bibliothek noch nicht kennt, lädt sie neu; der Kern meldet nur die geschriebene Datei (`written` in `stores/whiteboard.ts`).
- Relative Verweise eines persönlichen Boards gelten beim Übertragen nur in dem Projekt, in dem es entstand oder aus dem es kam; der persönliche Index merkt sich dessen Ordner (`origin`), eine persönliche Vorlage gibt ihn weiter. In jedem anderen Projekt, auch in einem anderen Worktree oder nach dem Verschieben des Projektordners, und bei älteren Boards ohne Herkunft werden sie Platzhalter. Die Herkunft gilt für das ganze Board, nicht je Knoten.
- Persönliche Boards öffnet nur die Bibliothek, denn das schnelle Zeichnen liest nur in der Umgebung.

## Schritte

1. `main` einmergen und die Bibliothek in die Kern-Erweiterung `canvas` legen.
2. Format, Dateimodul und Ablage vereinheitlichen (Entscheidungen 1 bis 3).
3. Übergänge zwischen beiden Arten: „Im Editor öffnen“, gemeinsame Liste (Entscheidungen 4 und 5). Dazu zeichnet die Vorschau der Bibliothek die Striche, bis 400 je Board, und das schnelle Zeichnen nennt die Karten, die es nicht zeigt.
4. Prüfung, Review und Abnahme der 14 Tickets.
