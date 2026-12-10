# Felder im Hauptbereich ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser. Farben, Schriften, Knöpfe, Seitenleiste, Kacheln, Kontextmenü, Raster-Popup, Teiler und Randzonen sind aus der App übernommen (`App.vue`, `SessionHeader.vue`, `SplitDivider.vue`, `EdgeDropZones.vue`, `SessionPicker.vue`, `ContextMenu.vue`, `FileExplorer.vue`, `SidePanel.vue`, `SessionTile.vue`). Grundlage ist der Plan [`../../specs/felder.md`](../../specs/felder.md) mit den Tickets 37 bis 44.

Echt sind die Dateinamen aus diesem Repo und die Ticketnummern in den Titeln der Sessions (Stand 9. Dezember 2026). Erfunden sind die Inhalte der Terminals, der Dateien und die Status der Sessions. Nichts wird gespeichert.

## Zum Durchklicken

1. **Übersicht „Sessions“** wie in der App (Kopf mit Zählern zum Filtern, „Neue Session“, Kacheln mit Terminal, Herkunft, Subagents und Ticket). Gibt es eine gemerkte Anordnung, öffnet der Knopf „Anordnung öffnen · n Felder“ sie wieder. Ein Klick auf eine Kachel öffnet die Session im Vollbild. Gibt es schon eine Anordnung, wird ihr Feld aktiv, oder die Session ersetzt das aktive Feld.
2. **Teilen:**
   - Eine Datei aus dem Explorer an den Rand eines Feldes ziehen. Jedes Feld hat vier Randzonen. Dateien, die schon in einem Feld stehen, sind ausgegraut und lassen sich nicht ziehen; ein Klick macht ihr Feld aktiv.
   - Ganz an einen Rand des Hauptbereichs ziehen (Datei, Session oder ein Feld an seiner Kopfzeile): links oder rechts entsteht eine Spalte über die ganze Höhe, oben oder unten eine Zeile über die ganze Breite.
   - Beliebig oft teilen: Ist ein Feld zu klein, geben die Nachbarn Platz ab; reicht der Hauptbereich nicht, rollt er.
   - Loslassen in der Mitte eines Terminals fügt `@pfad` ein.
   - Rechtsklick auf eine Datei: „Rechts daneben öffnen“, „Darunter öffnen“.
   - Ctrl+Shift+D und Ctrl+Shift+U (auf dem Mac Cmd) teilen das aktive Feld in ein leeres Feld mit „Session wählen“, „Neue Session“ und „Datei wählen“.
   - Der Knopf mit dem Raster-Symbol in der Kopfzeile öffnet das Raster-Popup. Eine Kachel daraus an eine Randzone ziehen.
   - Eine Session aus dem Session-Baum der Seitenleiste ziehen. Sessions, die schon in der Anordnung stehen, sind dort ausgegraut und lassen sich nicht ziehen; ein Klick macht ihr Feld aktiv.
3. **Felder:**
   - Klick macht ein Feld aktiv. Ctrl+Alt+Pfeil wechselt zum Nachbarfeld.
   - Die Kopfzeile ziehen verschiebt das Feld.
   - ✕ schließt das Feld; der Nachbar bekommt den Platz.
   - Vergrößern (⤢ oder Ctrl+Shift+M) zeigt nur das aktive Feld.
   - Teiler mit der Maus ziehen oder fokussieren und die Pfeiltasten, Pos1 und Ende nutzen. Ein Feld wird nie kleiner als 240 × 160 px.
   - Die Kopfzeile hat zwei Zeilen wie heute: Status, Model, Ort, Subagents und das verknüpfte Ticket (Klick öffnet es im Board, hier nur im Protokoll). sessions/45 hat kein Ticket und zeigt „Verknüpfen …“.
4. **Ungespeichert:**
   - In einer Datei tippen, dann Ctrl+Shift+G oder „Alle Sessions“: zurück zum Raster ohne Rückfrage. Eine Kachel bringt die Anordnung samt Änderung zurück.
   - ✕ an der geänderten Datei fragt nach.
5. **Esc:** In einer Datei oder Leseansicht führt Esc zurück zum Raster (oder hebt das Vergrößern auf). Im Terminal geht Esc an claude, das Protokoll sagt es.
6. **Zurück und Vor** in der Titelzeile stellen frühere Anordnungen wieder her; die Teiler stehen dann in der Mitte.

Die Leiste **Prototyp** oben rechts:

- **Kürzel als Knöpfe:** Ctrl+Shift+W, Ctrl+Shift+D und Ctrl+Alt+Pfeil behält mancher Browser für sich.
- **Viele Felder:** 8 Felder, darunter ein sehr langer Titel.
- **Umgebung neu öffnen,** wahlweise mit einer inzwischen beendeten Session (Leseansicht mit „Fortsetzen“) oder einer fehlenden Datei (Feld fällt weg).
- **Was geschrieben würde:** der Inhalt von `layouts.json`, der Verlauf, ein Protokoll mit allen Ansagen.
- **Zurücksetzen.**

## Direkt in einen Zustand springen

Auch für Bildschirmfotos:

| Hash | Zustand |
|---|---|
| `clickdummy.html` | Raster ohne Anordnung |
| `#layout=one` | Vollbild |
| `#layout=two` | zwei Felder |
| `#layout=three` | drei Felder |
| `#stress` | acht Felder |
| `#grid` | Übersicht mit gemerkter Anordnung und Knopf „Anordnung öffnen“ |
| `#empty` | leeres Feld |
| `#popup` | Raster-Popup |
| `#menu` | ⋯-Menü des aktiven Feldes |
| `#zoom&active=2` | zweites Feld vergrößert |
| `#dirty` | Datei mit ungespeicherten Änderungen |
| `#drag=2,bottom` | Datei schwebt über der unteren Randzone von Feld 2 |
| `#edge=left` | Datei schwebt am äußeren linken Rand (Spalte über die ganze Höhe) |
| `#edge=bottom` | Datei schwebt am äußeren unteren Rand (Zeile über die ganze Breite) |
| `#sessions` | Seitenleiste auf „Sessions“ |
| `#sessions&layout=three` | Session-Baum mit ausgegrauten Sessions, die in der Anordnung stehen |

`&panel` öffnet die Leiste dazu.

## Was der Clickdummy vorschlägt, ohne dass es entschieden ist

- **Schmale Felder** (unter 330 px, im Plan aufgenommen, noch nicht ausdrücklich bestätigt): Raster-Popup und Vergrößern wandern ins ⋯-Menü, damit der Titel lesbar bleibt. Das Statuswort bleibt immer ganz.
- **Neues Feld beim Teilen:** Liegt das geteilte Feld schon in einer Teilung derselben Richtung, kommt das neue Feld in diese Teilung, statt eine weitere zu verschachteln. Es teilt sich den Platz mit dem geteilten Feld.
