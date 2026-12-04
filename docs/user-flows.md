# User Flows

Stand: 3. Dezember 2026 (nach dem UI-Redesign). Die Begriffe *Umgebung*, *Session*, *Status*, *Ort*, *Übernehmen*, *Fortsetzen* und *Beenden* stehen im [Glossar](../GLOSSARY.md).

Die Tastenkürzel sind für macOS angegeben. Unter Windows gilt Ctrl statt Cmd; Abweichungen stehen in der [Tabelle der Kürzel](#tastenkürzel).

## Sitemap

```mermaid
flowchart TD
    launch(["App-Start"]) --> check["Prüfung: claude wird geprüft …"]
    check -- "claude fehlt oder ist zu alt" --> hint["Hinweis: Minimap kann noch nicht starten"]
    hint -- "Erneut prüfen" --> check
    check -- "ok" --> start["Startseite"]

    start -- "Karte, ＋ Ordner öffnen oder Ordner wechseln" --> env
    env -. "Minimap in der Kopfzeile oder Datei › Startseite" .-> start

    subgraph env ["Umgebungsfenster"]
        direction TB
        explorer["Explorer"]
        search["Datei suchen (Cmd+P)"]
        ctx["Rechtsklick-Menü eines Eintrags"]
        explorer --> search
        explorer --> ctx

        raster["Raster"]
        terminal["Vollbild-Terminal"]
        reading["Leseansicht"]
        newview["Ansicht Neue Session"]
        ended["Liste Beendet"]
        archive["Liste Archiv"]
        preview["Datei-Vorschau"]
        split["Geteilte Ansicht: zwei Hälften"]

        raster -- "Kachel, Ort App oder Hintergrund" --> terminal
        raster -- "Kachel, Ort Terminal oder nirgends" --> reading
        raster -- "＋ Neue Session / Cmd+N" --> newview
        raster -- "Beendet (n)" --> ended
        raster -- "Archiv" --> archive
        ended -- "Titel" --> reading
        reading -- "nach /bg oder Fortsetzen" --> terminal
        newview -- "gestartet" --> terminal
        explorer -- "Datei anklicken" --> preview
        search -- "Treffer" --> preview
        terminal -- "Daneben, Seite wählen oder Kachel ziehen" --> split
        reading -- "Daneben, Seite wählen oder Kachel ziehen" --> split
        preview -- "Datei oder Kachel an den Rand" --> split
        split -- "✕ an einer Hälfte" --> terminal
    end

    raster -. "Alt-Klick / Cmd+Shift+N" .-> dlgNew["Dialog Neue Session"]
    dlgNew -- "Starten" --> newview
    reading -. "Übernehmen" .-> dlgTake["Dialog Session übernehmen"]
    raster -. "✎ oder Rechtsklick" .-> dlgRename["Dialog Session umbenennen"]
    env -. "Cmd+Q bei laufenden Sessions" .-> quit["Rückfrage beim Beenden der App"]
```

Durchgezogene Pfeile wechseln die Ansicht. Gestrichelte Pfeile öffnen einen Dialog oder ein anderes Fenster. Aus jeder Ansicht im Hauptbereich führt **◀ Raster** zurück ins Raster.

## Übersicht der Ansichten

| Ansicht | Wie du hinkommst | Wie du sie verlässt |
| --- | --- | --- |
| Prüfung | Jedes Fenster zeigt sie zuerst | Wechselt von selbst |
| Hinweis „Minimap kann noch nicht starten“ | Die Prüfung von `claude` schlägt fehl | **Erneut prüfen** oder Fenster schließen |
| Startseite | App-Start, **Minimap** in der Kopfzeile, **Datei › Startseite**, Klick aufs Dock ohne offenes Fenster | Eine Umgebung öffnen |
| Umgebungsfenster | Karte auf der Startseite, **＋ Ordner öffnen**, **Ordner wechseln** | Fenster schließen oder Ordner wechseln |
| Raster | Standard im Umgebungsfenster, **◀ Raster** | Etwas anderes öffnen |
| Vollbild-Terminal | Kachel mit Ort *App* oder *Hintergrund* | **◀ Raster**. Esc geht hier ans Terminal, nicht an die App |
| Leseansicht | Kachel mit Ort *Terminal* oder *nirgends*, Titel in **Beendet** | **◀ Raster** oder Esc |
| Ansicht „Neue Session“ | Schnellstart oder **Starten** im Dialog | Öffnet nach dem Start das Vollbild, sonst **◀ Raster** |
| Liste „Beendet“ | **Beendet (n)** im Raster | **◀ Raster** |
| Liste „Archiv“ | **Archiv** im Raster | **◀ Raster** |
| Datei-Vorschau | Datei im Explorer, Treffer der Dateisuche | **◀ Raster**, Esc, ✕ in einer Hälfte |
| Geteilte Ansicht | Datei oder Kachel an den Rand ziehen | ✕ an einer Hälfte, **◀ Raster** |
| Dialog „Neue Session“ | **Mit Optionen**, Alt-Klick auf **＋ Neue Session**, Cmd+Shift+N | **Abbrechen**, Esc, **Starten** |
| Dialog „Session umbenennen“ | ✎ oder Rechtsklick › **Umbenennen** | **Abbrechen**, Esc, **Umbenennen** |
| Dialog „Session übernehmen“ | **Übernehmen** in der Leseansicht | **Abbrechen**, Esc |
| Popup „Session daneben öffnen“ | **◫ Daneben** | Esc, Klick daneben, Kachel herausziehen |
| Dateisuche | Lupe im Explorer, Cmd+P | Esc, Klick daneben, Treffer öffnen |

## 1. App starten

1. Die App öffnet die Startseite und prüft `claude`. Solange steht dort „claude wird geprüft …“.
2. Die Prüfung stellt in dieser Reihenfolge fest:
   - ob es den Befehl `claude` gibt,
   - ob `claude agents --json` eine Liste liefert,
   - ob `claude attach` unterstützt wird.
3. Schlägt ein Schritt fehl, zeigt das Fenster „Minimap kann noch nicht starten“ mit dem Problem und dem passenden Befehl zum Installieren oder Aktualisieren (`claude update`). **Erneut prüfen** wiederholt die Prüfung.
4. Ist die Prüfung einmal gelungen, prüfen spätere Fenster bis zum Beenden der App nicht noch einmal.

## 2. Startseite und Umgebung öffnen

1. Die Startseite zeigt **＋ Ordner öffnen** und darunter die zuletzt geöffneten Umgebungen, die neueste zuerst. Ohne Einträge steht dort „Noch keine Umgebung geöffnet.“
2. Jede Karte zeigt Name, Pfad, Zahl der Sessions, einen zusammengefassten Status und wann du die Umgebung zuletzt geöffnet hast. Zahl und Status aktualisieren sich live.
3. Ein Klick auf eine Karte oder die Wahl eines Ordners über **＋ Ordner öffnen** öffnet die Umgebung in einem eigenen Fenster. Die Startseite schließt sich danach.
4. Ist die Umgebung schon in einem Fenster offen, kommt dieses Fenster nach vorn. Ein zweites gibt es nicht.
5. Lässt sich der Ordner nicht lesen oder gibt es ihn nicht, erscheint „Dieser Ordner lässt sich nicht öffnen.“ Es öffnet sich nichts.
6. Der Papierkorb auf einer Karte nimmt die Umgebung aus der Liste. Der Ordner, seine Sessions und ein offenes Fenster bleiben; beim nächsten Öffnen steht sie wieder in der Liste.

Einträge lassen sich von der Startseite nicht entfernen.

## 3. Ordner wechseln

1. **Ordner wechseln** steht oben im Explorer.
2. Nach der Wahl eines Ordners öffnet sich dessen Fenster, und das bisherige schließt sich. Ist der Zielordner schon offen, kommt sein Fenster nach vorn.
3. Bei Abbruch oder Fehler bleibt das Fenster, wie es ist. Derselbe Ordner noch einmal ändert nichts.
4. Sessions des geschlossenen Fensters laufen im Hintergrund weiter.

## 4. Fenster schließen und App beenden

- **Fenster schließen** (Cmd+W): ohne Rückfrage. Sessions laufen im Hintergrund weiter. Unter macOS bleibt die App im Dock; ein Klick aufs Dock zeigt wieder die Startseite. Unter Windows beendet das letzte Fenster die App.
- **App beenden** (Cmd+Q): Laufen in offenen Umgebungen Sessions im Hintergrund, fragt die App „N Sessions laufen weiter im Hintergrund.“
  - **Weiterlaufen lassen** (Standard): Die App endet, die Sessions laufen weiter.
  - **Alle beenden**: Die App beendet diese Sessions und dann sich selbst. Scheitert eine, nennt die App sie und bleibt offen.
  - **Abbrechen** oder Esc: Die App bleibt offen.

Ohne laufende Sessions endet die App ohne Rückfrage.

## 5. Raster

1. Oben steht je Status eine Zahl: *braucht dich*, *frei*, *läuft*. Rechts davon **Beendet (n)** und **Archiv**.
2. Die erste Kachel ist **＋ Neue Session**. Danach folgen die Sessions, sortiert nach Status: *braucht dich*, *frei*, *läuft*, dann Sessions mit unbekanntem Status. Innerhalb eines Status bleibt die Startreihenfolge.
3. Archivierte Sessions und beendete Sessions ohne Ort stehen nicht im Raster, sondern in **Archiv** und **Beendet**.
4. Jede Kachel zeigt Titel mit ✎, Status als Wort und Farbe, Modell, letzte Aktivität, die letzte Nachricht, ihre Subagents und unten den Ort (*App*, *Terminal*, *Hintergrund*, *nirgends*). Bei *braucht dich* pulsiert der Rahmen in Amber, bei *läuft* in Blau. *Frei* hat einen ruhigen grünen Rahmen. Mit aktivierter Einstellung „Bewegung reduzieren“ bleiben die Rahmen statisch.
5. In der Mitte der Kachel steht je nach Ort:
   - ein kleines Live-Terminal, nur zum Zusehen, bei Sessions, die in diesem Fenster angehängt sind. Sessions im *Hintergrund* hängt die App dafür von selbst an,
   - „In einem anderen Fenster offen.“,
   - „Läuft in der Claude-Desktop-App/in VS Code. Hier nur zum Lesen.“,
   - beim Ort *Terminal* der Hinweis, dort `/bg` zu tippen,
   - beim Ort *nirgends* die letzten Nachrichten oder „Kein Verlauf vorhanden.“

## 6. Session öffnen

1. Klick, Enter oder Leertaste auf eine Kachel. Ist der Ort noch unbekannt („–“), lässt sie sich nicht öffnen.
2. Ort *App* oder *Hintergrund*: Das Terminal der Session öffnet sich im Vollbild. Darin läuft das normale `claude`. Ist die Session in einem anderen Fenster offen, kommt jenes Fenster nach vorn.
3. Ort *Terminal* oder *nirgends*: Die Leseansicht öffnet sich.
4. Über der Session stehen **Raster** und der Session-Wechsel. Bei ausreichend Platz führen bis zu zwei benannte Schnellwechsel direkt zu anderen Sessions. Wartende Sessions stehen zuerst. **Sessions** zeigt, wie viele andere Sessions gerade deine Aufmerksamkeit brauchen. Im Menü sind die Sessions nach Status gruppiert und bei wartenden Sessions steht die letzte Nachricht. Der Wechsel bleibt auch in der Leseansicht und Datei-Vorschau verfügbar.
5. Die Session-Kopfzeile zeigt Titel, Status, Modell, Ort, Subagents und die verfügbaren Aktionen. Das Terminal darunter behält seine eigene Darstellung.
6. Scheitert das Anhängen, steht im Terminal „Öffnen nicht möglich: …“ oder „„claude attach“ wurde beendet (Code n).“

## 7. Leseansicht

1. Zeigt den Verlauf der Session als Markdown, mit Syntaxfarben und Zeilennummern in Code-Blöcken. Werkzeuge und Subagents stehen als eigene, kurze Zeilen dazwischen.
2. Neue Nachrichten erscheinen live. Wer weiter oben liest, behält seine Stelle.
3. Je nach Session bietet die Kopfzeile **Übernehmen** oder **▶ Fortsetzen**.
4. Läuft die Session in der Claude-Desktop-App oder in VS Code, erklärt ein Hinweis, dass Übernehmen nur aus einem Terminal mit `/bg` geht.

## 8. Neue Session starten

**Schnellstart**
1. Klick auf **＋ Neue Session** oder Cmd+N.
2. Die Ansicht „Neue Session wird gestartet …“ erscheint. Danach öffnet sich die Session im Vollbild.

**Mit Optionen**
1. **Mit Optionen**, Alt-Klick auf **＋ Neue Session** oder Cmd+Shift+N öffnet den Dialog.
2. Felder:
   - **Startordner**: Suche über alle Ordner der Umgebung, mit Pfeiltasten und Enter. Die ganze Umgebung steht als „(ganze Umgebung)“ in der Liste.
   - **Model** und **Effort**, je mit „Standard (…)“.
   - **Berechtigungsmodus** als Auswahl. Der Modus ohne jede Rückfrage ist eigens markiert.
   - **Name (optional)** und **Erste Nachricht (optional)**.
3. **Starten** (oder das angezeigte Kürzel mit Enter) startet, **Abbrechen** oder Esc schließt. Ein Klick neben den Dialog schließt ihn nicht.

**Wenn der Start scheitert**
- Die Ansicht zeigt „Die neue Session ließ sich nicht starten.“ mit **Erneut versuchen**.
- Verlangt Claude Code zuerst eine Bestätigung (Vertrauen in den Startordner oder „ohne jede Rückfrage“), startet die Ansicht die Session gleich in einem Terminal im Fenster. Claude Code fragt dort selbst; du antwortest dort. Lehnst du ab, bietet die Ansicht **In Minimap bestätigen** und **Erneut versuchen** an.

## 9. Fremde Session übernehmen

Nur für eine Session mit Ort *Terminal*, die nicht in der Desktop-App oder VS Code läuft.

1. Kachel anklicken: Die Leseansicht öffnet sich.
2. **Übernehmen** öffnet den Dialog „Session übernehmen“. Er erklärt, im anderen Terminal `/bg` zu tippen oder bei leerer Eingabe ← zu drücken. **Kopieren** legt `/bg` in die Zwischenablage.
3. Sobald die Session im Hintergrund läuft, wechselt die Leseansicht von selbst ins Vollbild-Terminal der App.

## 10. Session fortsetzen

Nur für eine beendete Session (Ort *nirgends*).

1. **▶ Fortsetzen** in der Leseansicht, in der Liste **Beendet** oder im Rechtsklick-Menü.
2. Der Knopf zeigt „Wird fortgesetzt …“. Danach öffnet sich das Vollbild-Terminal, wenn du die Session gerade ansiehst.
3. Scheitert es, steht dort „Fortsetzen nicht möglich: …“, etwa weil der Arbeitsordner fehlt oder die Session inzwischen in einem Terminal läuft.

## 11. Session beenden

Nur für Sessions mit Ort *App* oder *Hintergrund*.

1. **■ Beenden** in der Kopfzeile oder im Rechtsklick-Menü.
2. Bei Status *läuft* fragt die App nach. Unter Windows erscheint auch bei offener Minimap-Terminalverbindung eine Rückfrage vor dem Trennen. „Abbrechen“ lässt die Verbindung offen. Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.
3. War die Session im Vollbild offen, tritt die Leseansicht an ihre Stelle. Die Session wandert in **Beendet**.

Eine Session im fremden Terminal beendest du erst nach dem Übernehmen.

## 12. Session umbenennen

1. ✎ auf der Kachel, in der Kopfzeile oder in **Beendet**, oder Rechtsklick › **Umbenennen**.
2. Der Dialog „Session umbenennen“ nimmt den neuen Namen. **Umbenennen** zeigt „Wird umbenannt …“, Fehler stehen im Dialog.
3. Bei einer Session in der App tippt die App `/rename <Name>` ins Terminal. Bei einer beendeten schreibt sie den Titel direkt.
4. Geht es gerade nicht, ist ✎ abgeblendet und nennt den Grund, siehe die Tabelle unten.

## 13. Rechtsklick auf eine Kachel

- **Öffnen**, sobald der Ort bekannt ist.
- **Umbenennen**, oder abgeblendet mit dem Grund.
- **Fortsetzen**, nur bei Ort *nirgends*. Öffnet die Leseansicht und setzt fort.
- **Beenden**. Bei Ort *Terminal* abgeblendet mit „Erst übernehmen, dann beenden“ oder dem Hinweis auf Desktop-App oder VS Code.

## 14. Beendet und Archiv

- **Beendet (n)** zeigt beendete Sessions, die nicht archiviert sind: Titel (öffnet die Leseansicht), ✎ und **▶ Fortsetzen**. Der Knopf ist bei 0 abgeblendet.
- **Archiv** zeigt die Titel archivierter Sessions, ohne Aktionen.

## 15. Subagents

Kachel und Kopfzeile im Vollbild zeigen die Subagents einer Session mit Name und Subagent-Status (*läuft*, *fertig*, *unbekannt*), live. Ohne Subagents steht „keine Subagents“.

## 16. Explorer

1. Der Explorer steht links neben dem Hauptbereich: Ordner zuerst, dann Dateien, nach Namen sortiert. Symbole zeigen den Dateityp. Versteckte Dateien und Ordner bleiben sichtbar und sind ausgegraut. In einem schmalen Fenster öffnet der Explorer über die Kopfzeile.
2. Klick, Enter oder Leertaste auf einen Ordner klappt ihn auf oder zu. Mit den Pfeiltasten, Pos1 und Ende bewegst du dich im Baum. **Alle zuklappen** schließt alle Ordner.
3. Klick auf eine Datei öffnet die Datei-Vorschau, in einer geteilten Ansicht in der aktiven Hälfte.
4. Verweise tragen „↗“. Ein Verweis auf ein Ziel außerhalb der Umgebung lässt sich weder öffnen noch ziehen.
5. Neue, geänderte und gelöschte Einträge erscheinen von selbst.

**Rechtsklick auf einen Eintrag** (auch Umschalt+F10 oder die Kontextmenü-Taste)
- **In Session einfügen**: setzt `@pfad` in das Terminal der aktiven Hälfte, ohne abzuschicken. Nur aktiv, wenn dort ein bedienbares Terminal offen ist.
- **Daneben öffnen** (nur Dateien): öffnet die Datei in der zweiten Hälfte, wie das Ziehen an den rechten Rand. Ist schon geteilt, ersetzt sie den Inhalt der zweiten Hälfte. Zeigt der Hauptbereich nichts, öffnet sie sich dort.
- **Im Standardprogramm öffnen**
- **Im Finder zeigen** (Windows: **Im Datei-Explorer zeigen**)
- **Pfad kopieren**: kopiert den Pfad relativ zur Umgebung.

## 17. Datei suchen

1. Lupe im Explorer oder Cmd+P öffnet die Suche über alle Dateinamen der Umgebung, auch in `.git` und `node_modules`. Über einem Dialog öffnet sie sich nicht.
2. Die Suche findet Buchstaben in ihrer Reihenfolge, auch verteilt. Teile mit Leerzeichen dürfen in beliebiger Reihenfolge passen. Treffer im Dateinamen und an Wortanfängen stehen weiter oben. Treffer aus `.git` und `node_modules` stehen hinter allen anderen.
3. Pfeiltasten wählen, Enter oder Klick öffnet. Die Datei erscheint in der Vorschau, und der Baum klappt bis zu ihr auf und scrollt hin.
4. Esc schließt nur die Suche.

## 18. Datei-Vorschau

1. Die Kopfzeile zeigt **◀ Raster**, Dateiname, Pfad, bei Markdown **Gerendert** und **Quelltext**, dazu **◫ Daneben**, **⋯** und in einer Hälfte ✕. **⋯** öffnet dasselbe Menü wie der Rechtsklick im Explorer: **In Session einfügen**, **Im Standardprogramm öffnen**, **Im Finder zeigen** (Windows: **Im Datei-Explorer zeigen**), **Pfad kopieren**.
2. Text und Code erscheinen mit Syntaxfarben, wo die Sprache bekannt ist, und mit Zeilennummern. Die Nummern bleiben beim waagerechten Scrollen stehen und kommen beim Kopieren nicht mit.
3. Markdown erscheint gerendert, ohne Zeilennummern. Links ins Netz öffnen den Browser. Bilder aus dem Netz lädt die App nicht.
4. Bilder (png, jpg, gif, svg, webp) bis 20 MB erscheinen als Bild.
5. Sonderfälle:
   - Text über 1 MB: nur der Anfang, mit Hinweis und **Im Standardprogramm öffnen**.
   - Binärdateien, PDFs, größere Bilder: „Keine Vorschau“ und **Im Standardprogramm öffnen**.
   - Datei fehlt, Verweis nach außen, nicht lesbar: „Keine Vorschau“ mit Grund, ohne Knopf.
6. Ändert sich die Datei, lädt die Vorschau von selbst neu.
7. Esc führt im Vollbild zurück ins Raster und schließt in einer geteilten Ansicht nur diese Hälfte.

## 19. Datei oder Ordner ins Terminal ziehen

1. Einen Eintrag aus dem Explorer auf ein Session-Terminal im Vollbild oder in einer Hälfte ziehen.
2. Beim Loslassen steht `@pfad` in der Eingabe, ohne abzuschicken. Namen mit Leerzeichen kommen in Anführungszeichen.
3. Unter Windows nimmt das Terminal auch Dateien und Ordner aus dem Datei-Explorer an: Beim Loslassen steht der volle Pfad in der Eingabe, mit Leerzeichen in Anführungszeichen, mehrere durch Leerzeichen getrennt. Unter macOS geschieht bei Einträgen aus anderen Programmen nichts.
4. Auf Kacheln im Raster und auf ein nicht laufendes Terminal geschieht nichts. Einträge mit Namen, die sich nicht als `@pfad` übergeben lassen, lassen sich gar nicht ziehen.

## 20. Geteilte Ansicht

**Teilen mit einer Datei**
1. Eine Session, eine Leseansicht oder eine Datei füllt den Hauptbereich.
2. Eine Datei (keinen Ordner) aus dem Explorer ziehen. Links und rechts erscheinen Randzonen. Über einer Zone halbiert sich die Ansicht schon beim Ziehen und zeigt „Hier öffnen“.
3. Loslassen öffnet die Datei in der freien Hälfte. Loslassen anderswo oder Abbrechen stellt das Vollbild wieder her.

**Teilen mit einer Session**
1. **◫ Daneben** oder **Gehe zu → Daneben öffnen …** öffnet das Popup „Session daneben öffnen“ mit den Kacheln. Die schon offene Session und Sessions mit unbekanntem Ort sind abgeblendet.
2. Wähle eine Kachel und dann die gewünschte Seite. Du kannst die Kachel auch an einen Rand ziehen. Beim Ziehen verschwindet das Popup und die Randzonen erscheinen.
3. Die Session öffnet sich in der gewählten Hälfte als Terminal bei Ort *App* oder *Hintergrund*, sonst als Leseansicht.

**In der geteilten Ansicht arbeiten**
- Ein Klick in eine Hälfte macht sie aktiv. Nur die aktive Hälfte bekommt Tastatur, **In Session einfügen** und neu geöffnete Dateien.
- Ziehe den Teiler stufenlos zwischen 15 % und 85 % oder verschiebe ihn mit den Pfeiltasten. Jede neue Teilung beginnt bei 50/50. In einem schmalen Fenster liegen die Hälften untereinander.
- Der Session-Wechsel ersetzt die aktive Hälfte. Wenn die gewählte Session schon daneben geöffnet ist, wird diese Hälfte aktiv.
- ✕ schließt eine Hälfte, die andere füllt wieder den Hauptbereich. **◀ Raster** schließt beide.
- Mehr als zwei Hälften gibt es nicht: Bei geteilter Ansicht ist **◫ Daneben** abgeblendet, und Randzonen erscheinen nicht.

## Aktionen nach Ort

| Ort | Öffnet als | Übernehmen | Fortsetzen | Beenden | Umbenennen |
| --- | --- | --- | --- | --- | --- |
| *App* | Vollbild-Terminal (oder das andere Fenster) | – | – | ja, unter Windows mit Rückfrage, sonst bei *läuft* | nur bei *frei* |
| *Hintergrund* | Vollbild-Terminal | – | – | ja, Rückfrage bei *läuft* | nein: „Geht, sobald die App angehängt ist.“ |
| *Terminal* | Leseansicht | ja | – | nein: „Erst übernehmen, dann beenden“ | nein: „Im Terminal /rename tippen.“ |
| *Terminal*, in Desktop-App oder VS Code | Leseansicht mit Hinweis | nein | – | nein, dort beenden | nein, dort umbenennen |
| *nirgends* (in **Beendet**) | Leseansicht | – | ja | – | ja |
| unbekannt („–“) | lässt sich nicht öffnen | – | – | – | nein |

## Tastenkürzel

Die Kürzel aus dem Menü stehen auch in den Tooltips der Knöpfe. Sie kommen aus `src/shared/menu-keys.ts`.

| macOS | Windows | Menü | Wo | Wirkung |
| --- | --- | --- | --- | --- |
| Cmd+N | Ctrl+N | Datei | Umgebungsfenster | Neue Session per Schnellstart |
| Cmd+Shift+N | Ctrl+Shift+N | Datei | Umgebungsfenster, auch aus dem Terminal | Dialog „Neue Session“ |
| Cmd+P | Ctrl+P | Datei | Umgebungsfenster | Datei suchen |
| Cmd+O | Ctrl+Shift+O | Datei | Jedes Fenster, auch aus dem Terminal | Ordner öffnen (wie **Ordner wechseln**) |
| Cmd+Shift+G | Ctrl+Shift+G | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Zurück zum Raster |
| Cmd+Shift+S | Ctrl+Shift+S | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Session wechseln: Liste oben auf, Fokus darin; im Raster Fokus auf die erste Kachel |
| Cmd+Shift+A | Ctrl+Shift+A | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Nächste Session, die dich braucht, reihum in der Folge des Rasters |
| Cmd+Shift+D | Ctrl+Shift+D | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Daneben öffnen: Popup „Session daneben öffnen“ |
| Cmd+W | Ctrl+W | Datei | Jedes Fenster; unter Windows nicht aus dem Terminal | Fenster schließen |
| Cmd+Q | – | Minimap | App | App beenden, bei laufenden Sessions mit Rückfrage |
| Alt-Klick auf **＋ Neue Session** | Alt-Klick | – | Raster | Dialog „Neue Session“ |
| Enter, Leertaste | Enter, Leertaste | – | Kachel, Explorer | Öffnen, Ordner auf- oder zuklappen |
| Umschalt+F10, Kontextmenü-Taste | dieselben | – | Explorer | Menü des Eintrags |
| Pfeiltasten, Enter | dieselben | – | Dateisuche, Startordner im Dialog | Treffer wählen und öffnen |
| Esc | Esc | – | Dateisuche, Dialoge, Popup | Schließen |
| Esc | Esc | – | Leseansicht, Datei-Vorschau | Zurück ins Raster, in einer Hälfte: diese Hälfte schließen |

Im Fenster der Startseite sind **Neue Session**, **Datei suchen** und alles unter **Gehe zu** aus.

Im Vollbild-Terminal gehen die übrigen Tasten an `claude`, auch Esc, Ctrl+N, Ctrl+P, Ctrl+O und Ctrl+W. Unter Windows nimmt Ctrl+Shift mit einem Buchstaben aus der Tabelle `claude` nichts weg: Das Terminal schickt dafür dasselbe Zeichen wie für Ctrl mit dem Buchstaben, und das bleibt bei `claude`. Darum öffnet unter Windows Ctrl+Shift+O den Ordner, denn Ctrl+O zeigt in Claude Code das Transcript.
