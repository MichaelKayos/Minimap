# Clickdummy: Projektkarte

Lokale Erweiterung von [PR #268](https://github.com/MichaelKayos/Minimap/pull/268), Stand 2058a44. [Spezifikation der Projektkarte](https://github.com/MichaelKayos/Minimap/blob/2058a44da961e4dfa87b7bf790b9a524e51bf564/.scratch/projektkarte/spec.md) und [Produktmodell](../../../architecture/research/ecs-studio.md).

## Runde 6 · Von der Idee zum überprüfbaren Auftrag

Über „Idee entwickeln“ in der Projektkarte öffnen. Nach dem lokalen Build stehen auch die Sprungziele unten zur Verfügung. Beim Neuladen gehen die Beispieleingaben verloren.

1. [Objekte](dist/clickdummy.html#objekte) öffnen. „Neues Objekt“ wählen, „Anfrage“, „Absender, Frist, Status“ und „Antwort anfordern“ eingeben. Im erzeugten Index zwei Einträge anlegen, einen filtern, öffnen und bearbeiten. „Löschen“ zuerst abbrechen und dann bestätigen. Die Eintragsdaten bleiben im Browser und werden nicht als Teil des Auftrags exportiert.
2. Unter „Eigenschaften“ das Feld Status öffnen. Der Verweis führt zu den Aktionen des Objekts. Jede Aktion hat einen eigenen Detailabschnitt. Die Felder im Versuch sind Textfelder. Die weiteren Feldtypen beschreibt [Ticket 36](../../../studio-ecs/issues/36-objekttypen.md).
3. „Idee & Ablauf“ zeigt die Schritte in Alltagsbegriffen. „Technik“ ergänzt die Kennungen und öffnet den Zugang zu Inventar, Ereignissen und Schnittstellen. „Simulieren“ läuft bis zur nächsten Bestätigung. Anschließend den Ablauf zu Ende spielen.
4. [Übergabe](dist/clickdummy.html#auftrag) öffnen. Zielgruppe, Erfolgs- und Fehlerfall sowie ausgeschlossenen Umfang angeben. Bei einer offenen Entscheidung bleibt nur der Entwurfsexport verfügbar. Nach der Prüfung den Auftrag bestätigen und als JSON exportieren. Eine geänderte Grundlage entwertet die Bestätigung. Das Schema ist ein Vorschlag. Es startet keine Ausführung.

[Review](../../../studio-ecs/research/review.md) · [Umsetzungstickets](../../../studio-ecs/spec.md)

## Runde 5 · Das Studio als Systemmodell

1. [Systemmodell öffnen](dist/clickdummy.html#systeme) oder oben in der Projektkarte „Idee entwickeln“ wählen. „Bei einem Git-Commit einen Agenten mit dem Review beauftragen“ eingeben. Ein lokaler Vorschlag reagiert auf Schlüsselwörter. „Als Kopie übernehmen“ ändert den Entwurf. Der Verlauf erlaubt die Rücknahme.
2. Knoten auswählen, verschieben, entfernen oder einen weiteren Baustein ergänzen. Eine zusätzliche Bestätigung einfügen. „Simulieren“ läuft bis zum Halt. Einzelschritt, Bestätigen und Neustart ändern nur den simulierten Verlauf. Die Ereignisnamen beziehen sich auf #288. Der Clickdummy veröffentlicht keine Ereignisse an die App.
3. „Dokumentation“ zeigt den aktuellen Entwurf und erlaubt einen JSON-Download. Die Schritte führen zurück zur Auswahl. Die Beispielanimation und die Dokumentation lesen dasselbe Modell. Die Darstellung eines Vorschlags bedeutet keine fachliche Abnahme.
4. [Inventar](dist/clickdummy.html#inventar) nach Git-Stand, Art und Pfad filtern. Die Zahlen zählen Dateien mit Hinweisen je Kategorie. Für den lokalen Stand lässt sich ein Runtime- oder Watcher-Kandidat dem Entwurf zuordnen. Das ist eine Hypothese. Laufende Instanzen wurden nicht untersucht.
5. [Erweiterungen und API](dist/clickdummy.html#zugriff) bietet denselben Operationskatalog für Studio, Extension, CLI und MCP. Mit Leserecht „edit“ versuchen, danach die Testfreigabe wechseln und denselben Aufruf wiederholen. Die alte Revision darf beim erneuten Senden nicht mehr passen. „simulate“ läuft bis zur Rückfrage, „confirm“ setzt fort. Die Namen folgen [PR #280](https://github.com/MichaelKayos/Minimap/pull/280). Alle Aufrufe sind lokale Simulationen. Es gibt keine echten Tokens, Registrierungen oder Schreibaufrufe. „activate“ bleibt in der Vorschau gesperrt.

Ein eigenes System lässt sich unter „Eigenes System definieren“ oder über die Operation `register` ergänzen. Einträge aus beiden Wegen tauchen im gemeinsamen Modell auf. Eigene Definitionen liefern einen benannten Simulationsschritt mit Entität, Komponente und optionaler Bestätigung. Sie führen keinen fremden Code aus. Neuladen verwirft die Testdaten.

### Umfang von Workflows

[Workflows im ECS](dist/clickdummy.html#workflows) oder „Workflows“ auf der Karte wählen. Die zehn Bereiche erschließen alle **56 vorhandenen Tickets** der beiden untersuchten Stände. 01–26 stammen aus 30fb9f4, 29–58 aus [PR #276](https://github.com/MichaelKayos/Minimap/pull/276) bei 0facb26. 27 und 28 kommen in diesen Quellen nicht vor. Die Projektkarte zeigt die Tickets in „Nah“ und in der Liste. Quelltexte der Tickets und Modellbegriffe bleiben deutsch.

- Die Suche berücksichtigt Titel, Nummer, Entität, Komponente und System. Den Stand je Ticket zeigen die Quelle und die Abnahmekriterien. Die Links auf Code und Test zeigen den zugehörigen Bereich. Ein Häkchen gibt den Ticketstand wieder. Es sagt nichts über einen aktuellen Testlauf.
- „Kopie erstellen“ ermöglicht zusätzliche Bestätigungen. „Im Ablauf testen“ öffnet den vorhandenen Schritt. „Schritt ansehen“ lässt einen fehlenden Schritt in der Vorschau, bis „Am Ende hinzufügen“ gewählt wird. Die Simulation berücksichtigt die gesetzten Bestätigungen.
- „Canvas-Beispiel öffnen“ lädt den unveränderten Workflow-Clickdummy aus #276 als isolierte Vorschau. Der dortige BPMN-Editor verarbeitet die Kopie nicht. „Workflow-ECS“ führt zur Auswahl zurück.

### Datenstände

`workflow-vorlage.html` ist der unveränderte Stand von `.scratch/workflows/prototype/workflows/clickdummy.html` aus 0facb26. `workflow-tickets.json` enthält Titel, Trackerstatus und Kriterien aus den zwei Ständen sowie die 22 manuellen Prüfwege aus `.scratch/workflows/specs/pruefung.md`. Die gezeigten Ausschnitte sind lesbare Momentaufnahmen.

`node .scratch/projektkarte/prototype/projektkarte/inventar.mjs` im Repository aktualisiert `inventar.json` aus HEAD und den lokal verfügbaren Git-Objekten von #288, #280 und #276. Danach den Clickdummy neu bauen. Erfasst werden Dateien unter `src/` mit bekannten Einstiegspunkten, Benennungen und Aufrufmustern. Kommentare, Typen und indirekte Aufrufe können zu Fehlzuordnungen oder Lücken führen. Die Ereignisauswahl ist ebenfalls ein statischer Ausschnitt aus #288. Es gibt keinen Zugriff auf Prozesslisten, laufende Sessions oder fremde Projekte.

## Runde 4 · Eine eingebaute Regel kopieren

[Regelgraph direkt öffnen](dist/clickdummy.html#graph) oder vom Design-Studio über „Im Studio öffnen“ zum Reiter „Regelgraph“ wechseln. Der Ausschnitt zeigt die Entscheidung über zwei bewertete Kandidaten innerhalb von „Ziel zuordnen“. Die übrigen Schritte der Zuordnung bleiben im Reiter „Verhalten“.

1. „Kopie erstellen“ wählen. „Schwellenwerte“ ist ausgewählt. Den Mindestabstand von 30 auf 32 erhöhen. Bei 95 und 64 Punkten bleibt das Original zugeordnet, die Kopie meldet „Mehrdeutig“. Der aktive Weg wechselt im Graphen.
2. „Eingebaut“ und „Meine Kopie“ vergleichen. Die Schwellen des Originals sind gesperrt. Mit „Zurücksetzen“ die Ausgangswerte wiederherstellen und mit „Rückgängig“ den letzten Reset zurücknehmen.
3. Bei den Ausgangswerten „Auch sichere Treffer bestätigen lassen“ aktivieren. Jetzt zeigt die Kopie einen Vorschlag ohne Marker. „Kandidaten“ öffnet die gemeinsamen Testdaten. Punktwerte und Schlüssel lassen sich unabhängig vom Entwurf variieren.
4. „Weitere Fälle ausprobieren“ vergleicht dieselben fünf Eingaben auf beiden Seiten. Ein Klick auf eine Zeile übernimmt deren Werte. Die Daten für diese kleine Simulation sind keine zusätzlichen Prüfnachweise.

Das Original ruft die eingebaute Funktion `decide` auf. Die Kopie ist ein lokaler Modellversuch mit veränderbaren Parametern und Bestätigungsregel. Der Graph zeigt eine feste Topologie. Bereits bestätigte Ziele, Gruppenkonflikte und verborgene Elemente liegen außerhalb dieses Schritts. Die Beispiele setzen sichtbare Kandidaten voraus. Die Kopie bleibt beim Wechsel der Studio-Reiter und auf dem Rückweg zur Karte im Speicher. Neuladen verwirft sie. Es wird keine echte Funktion ersetzt.

## Runde 3 · Vom Projekt zum Verhalten

1. [Projektkarte öffnen](dist/clickdummy.html#minimap). Das Feature Design-Studio ist ausgewählt. Alternativ in „Nah“ oder „Liste“ Ticket 19 wählen.
2. „Im Studio öffnen“ führt zum Ablauf „Markierungen wiederfinden“. Die drei Funktionen lassen sich einzeln anwählen.
3. „Eindeutiger Treffer“ wählen. Den zweiten Wert von 64 auf 66 erhöhen. Bei einem Vorsprung von 29 Punkten wechselt das Ergebnis auf „Mehrdeutig“. „Verborgenes Ziel“ zeigt eine Zuordnung ohne Marker.
4. „Aufbau“ öffnet den Modellvorschlag zur ausgewählten Funktion. „Prüfnachweise“ verlinkt den zugehörigen Test und den gewählten Fall. Die Sichtprüfung bleibt offen.
5. Esc oder „Projektkarte“ führt zur bisherigen Ansicht mit Auswahl zurück. Kein Schreibzugriff auf das Projekt.

Die Idee über dem Design-Studio ist beispielhaft. Feature und Ticket stammen aus Minimap, Stand 30fb9f4. Die erste und zweite Probe starten mit vorgegebenen Bewertungen und nutzen die echte Entscheidung `decide`. Die übrigen Fälle laufen mit Beispieldaten durch `reanchor`. Die Anzeige nutzt `targetWord` und `markerBoxes`. Die ECS-Zuordnung ist ein Entwurf. Die Testzahlen stammen aus dem lokalen Lauf vom 21.12.2026 und werden nicht live abgefragt. GitHub-Links öffnen die betreffenden Dateien am untersuchten Stand.

```
npm run clickdummy -- projektkarte/projektkarte
npm run clickdummy:build -- projektkarte/projektkarte   # dist/clickdummy.html, öffnet über file:///
```

## Zustände (Hash)

| Hash | Was |
|---|---|
| `#minimap` | Einstieg mit ausgewähltem Design-Studio |
| `#funktion`, `#ecs`, `#graph`, `#nachweise` | Direkt ins Studio mit Rückweg zu Ticket 19 |
| `#objekte`, `#auftrag`, `#systeme` | Eigene Einträge, Übergabe oder Idee und Ablauf |
| `#workflows`, `#inventar`, `#zugriff` | Workflows, Laufzeiten oder Schnittstellen |
| `#uebersicht` | Weit: Spalten Idee, Feature, Stand; das Feature trägt „n braucht dich“ oder „n offen“ |
| `#nah` | Nah: Idee als Kopf ihrer Bahn, Spalten Feature, Ticket, Session, Worktree, Pull Request |
| `#herkunft` | Nah mit gewählter abgezweigter Codex-Session: Herkunft und Folgen hell, Rest leiser, Linien nur dafür, Details rechts |
| `#braucht-dich` | Nah, gewählt die erste Session, die dich braucht |
| `#liste` | dieselben Daten als Baumtabelle |

Randfälle: `&leer`, `&lange-namen`. Last: `&last` (über 150 Sessions). Sprache: `&lang=en`.

## Bedienen

- Tab führt in die Karte (ein Tabstopp). Pfeil links: Herkunft, rechts: erste Folge, hoch/runter: in der Spalte. Enter oder Leertaste wählt, Esc hebt auf.
- `+`/`-` oder die Knöpfe zoomen. `N` oder „n brauchen dich“ springt reihum zur nächsten Session, die dich braucht.
- Die Übersicht unten links ist die Minimap der Karte: eine Zeile je Bahn (Idee), mit „braucht dich“ oder „läuft“ als Wort; das Sichtfenster ist eine getönte Fläche, gemessen an den Bahnen. Ein Klick springt ohne Schwenk. Passt die Karte in die Sicht, fehlt sie.
- In Nah bleiben Kopf der Bahn, Feature und Ticket beim Bildlauf oben stehen. Unter 760 px liegen die Details unten.
- Liste: Pfeile hoch/runter, rechts auf/hinein, links zu/hinaus, Enter wählt. Auswahl gilt in Karte und Liste.

## Echt und erfunden

- Echt: Stile, Tokens, `.page`, `.segmented`, `.button`, `AppIcon`, die Wörter für den Status einer Session (`m().status.session`, `sessionCount`).
- Erfunden sind die übrigen Projektdaten. Layout und Herkunft stehen in `karte.ts`, die Entwürfe der Kataloge in `texte.ts` und `studio-texte.ts`. Es gibt noch keinen Vertrag `project-map.*`.
- Die Seite steht allein, ohne Fenster, Ribbon und Statusleiste der App. „Im Studio öffnen“ navigiert bei Design-Studio und Workflows. „Öffnen“ bei den übrigen Beispielen ist ein Platzhalter.

## Gesehen und nicht gesehen

Im Browser durchgeklickt: Übersicht, Nah, Herkunft, Liste bei 1211 px. Runde 2 mit Playwright gemessen bei 1280 und 700 px, auch `#last` mitten im Bildlauf ([Critique](../../research/projektkarte/critique-runde-1.md)). Nicht geprüft: Screenreader.
