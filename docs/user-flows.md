# User Flows

Stand: 3. Dezember 2026 (nach dem UI-Redesign). Die Begriffe *Umgebung*, *Session*, *Status*, *Ort*, *Übernehmen*, *Fortsetzen* und *Beenden* stehen im [Glossar](../GLOSSARY.md).

Die Tastenkürzel sind für macOS angegeben. Unter Windows gilt Ctrl statt Cmd.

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
    preview -. "Esc, Raster, Fenster zu, Cmd+Q mit ungespeicherten Änderungen" .-> dlgSave["Rückfrage Speichern, Verwerfen, Abbrechen"]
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

Einträge lassen sich von der Startseite nicht entfernen.

## 3. Ordner wechseln

1. **Ordner wechseln** steht oben im Explorer.
2. Nach der Wahl eines Ordners öffnet sich dessen Fenster, und das bisherige schließt sich. Ist der Zielordner schon offen, kommt sein Fenster nach vorn.
3. Bei Abbruch oder Fehler bleibt das Fenster, wie es ist. Derselbe Ordner noch einmal ändert nichts.
4. Sessions des geschlossenen Fensters laufen im Hintergrund weiter.

## 4. Fenster schließen und App beenden

- **Fenster schließen** (Cmd+W): ohne Rückfrage, außer eine Datei hat ungespeicherte Änderungen (Ablauf 18a). Sessions laufen im Hintergrund weiter. Unter macOS bleibt die App im Dock; ein Klick aufs Dock zeigt wieder die Startseite. Unter Windows beendet das letzte Fenster die App.
- **App beenden** (Cmd+Q): Hat in einem Fenster eine Datei ungespeicherte Änderungen, fragt die App zuerst danach (Ablauf 18a); „Abbrechen“ lässt die App offen. Laufen in offenen Umgebungen Sessions im Hintergrund, fragt die App „N Sessions laufen weiter im Hintergrund.“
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
- Verlangt Claude Code zuerst die Bestätigung des Startordners, zeigt die Ansicht den Befehl dafür mit **Befehl kopieren**. Du führst ihn in einem Terminal aus, bestätigst den Ordner in Claude Code und klickst dann **Erneut versuchen**.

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
2. Bei Status *läuft* fragt die App „„…“ läuft noch. Beenden?“. Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.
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

**Rechtsklick auf einen Eintrag**
- **In Session einfügen**: setzt `@pfad` in das Terminal der aktiven Hälfte, ohne abzuschicken. Nur aktiv, wenn dort ein bedienbares Terminal offen ist.
- **Im Standardprogramm öffnen**
- **Im Finder zeigen** (Windows: **Im Datei-Explorer zeigen**)
- **Pfad kopieren**: kopiert den Pfad relativ zur Umgebung.

## 17. Datei suchen

1. Lupe im Explorer oder Cmd+P öffnet die Suche über alle Dateinamen der Umgebung, auch in `.git` und `node_modules`. Über einem Dialog öffnet sie sich nicht.
2. Die Suche findet Buchstaben in ihrer Reihenfolge, auch verteilt. Teile mit Leerzeichen dürfen in beliebiger Reihenfolge passen. Treffer im Dateinamen und an Wortanfängen stehen weiter oben.
3. Pfeiltasten wählen, Enter oder Klick öffnet. Die Datei erscheint in der Vorschau, und der Baum klappt bis zu ihr auf und scrollt hin.
4. Esc schließt nur die Suche.

## 18. Datei-Vorschau

1. Die Kopfzeile zeigt **◀ Raster**, Dateiname (mit `*`, solange es ungespeicherte Änderungen gibt), Pfad, bei Markdown **Gerendert** und **Quelltext**, dazu **◫ Daneben** und in einer Hälfte ✕.
2. Text und Code erscheinen mit Syntaxfarben, wo die Sprache bekannt ist, und mit Zeilennummern. Die Nummern bleiben beim waagerechten Scrollen stehen und kommen beim Kopieren nicht mit.
3. Markdown erscheint gerendert, ohne Zeilennummern. Links ins Netz öffnen den Browser. Bilder aus dem Netz lädt die App nicht.
4. Bilder (png, jpg, gif, svg, webp) bis 20 MB erscheinen als Bild.
5. Sonderfälle:
   - Text über 1 MB: nur der Anfang, mit Hinweis und **Im Standardprogramm öffnen**.
   - Binärdateien, PDFs, größere Bilder: „Keine Vorschau“ und **Im Standardprogramm öffnen**.
   - Datei fehlt, Verweis nach außen, nicht lesbar: „Keine Vorschau“ mit Grund, ohne Knopf.
6. Ändert sich die Datei, lädt die Vorschau von selbst neu.
7. Esc führt im Vollbild zurück ins Raster und schließt in einer geteilten Ansicht nur diese Hälfte. Bei ungespeicherten Änderungen kommt vorher die Rückfrage (Ablauf 18a).

## 18a. Datei bearbeiten

1. Text und Code sind in der Vorschau sofort bearbeitbar: Klick setzt die Schreibmarke, Tippen ändert den Text. Syntaxfarben und Zeilennummern bleiben. Bei Markdown ist **Gerendert** nur zum Lesen, **Quelltext** bearbeitbar; beim Umschalten geht nichts verloren, **Gerendert** zeigt den ungespeicherten Stand.
2. Nur lesbar sind gekürzte große Dateien (Hinweis im Banner), Dateien ohne Vorschau und Verweise nach außen.
3. Ein `*` hinter dem Dateinamen zeigt ungespeicherte Änderungen. **Cmd+S** (oder **Datei › Speichern**) speichert die aktive Hälfte; danach verschwindet das `*`. Macht man die Änderung von Hand rückgängig, verschwindet es ebenfalls.
4. Zeilenenden, BOM und der abschließende Zeilenumbruch bleiben erhalten. Scheitert das Speichern, nennt ein roter Hinweis den Grund; `*` und Text bleiben.
5. **Verlassen mit ungespeicherten Änderungen:** Bei Esc, **◀ Raster**, einer anderen Datei oder Session in derselben Hälfte, ✕, **Neue Session**, Umgebung wechseln oder schließen, Fenster schließen und Cmd+Q fragt die App: **Speichern**, **Verwerfen**, **Abbrechen** (Esc im Dialog = Abbrechen). Speichern geht erst weiter, wenn es gelang. Mehrere geänderte Dateien fragt die App nacheinander. Bei Cmd+Q kommt diese Rückfrage vor der zu den laufenden Sessions. Ohne ungespeicherte Änderungen fragt die App nie.
6. **Datei ändert sich von außen:** Ohne `*` lädt die Vorschau still nach. Mit `*` bleibt der eigene Text, und ein Hinweis „Die Datei wurde außerhalb geändert.“ bietet **Neu laden** und **Meine Fassung behalten**. Speichern über eine geänderte Datei fragt mit **Überschreiben** nach. Wird die Datei gelöscht oder unbearbeitbar, bleibt der Text, und ein Hinweis sagt es; Speichern legt eine gelöschte Datei neu an.
7. **Datei › Automatisch speichern** (aus, solange man es nicht einschaltet; gilt für die ganze App und bleibt über den Neustart): Eine Sekunde nach der letzten Eingabe speichert die App von selbst, beim Verlassen sofort und ohne Rückfrage. Scheitert es, kommt eine Meldung, und beim Verlassen fragt die App doch. Bei einer Änderung von außen pausiert es, bis man im Hinweis gewählt hat.

## 19. Datei oder Ordner ins Terminal ziehen

1. Einen Eintrag aus dem Explorer auf ein Session-Terminal im Vollbild oder in einer Hälfte ziehen.
2. Beim Loslassen steht `@pfad` in der Eingabe, ohne abzuschicken. Namen mit Leerzeichen kommen in Anführungszeichen.
3. Auf Kacheln im Raster, auf ein nicht laufendes Terminal und bei Einträgen aus anderen Programmen geschieht nichts. Einträge mit Namen, die sich nicht als `@pfad` übergeben lassen, lassen sich gar nicht ziehen.

## 20. Geteilte Ansicht

**Teilen mit einer Datei**
1. Eine Session, eine Leseansicht oder eine Datei füllt den Hauptbereich.
2. Eine Datei (keinen Ordner) aus dem Explorer ziehen. Links und rechts erscheinen Randzonen. Über einer Zone halbiert sich die Ansicht schon beim Ziehen und zeigt „Hier öffnen“.
3. Loslassen öffnet die Datei in der freien Hälfte. Loslassen anderswo oder Abbrechen stellt das Vollbild wieder her.

**Teilen mit einer Session**
1. **◫ Daneben** öffnet das Popup „Session daneben öffnen“ mit den Kacheln. Die schon offene Session und Sessions mit unbekanntem Ort sind abgeblendet.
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
| *App* | Vollbild-Terminal (oder das andere Fenster) | – | – | ja, Rückfrage bei *läuft* | nur bei *frei* |
| *Hintergrund* | Vollbild-Terminal | – | – | ja, Rückfrage bei *läuft* | nein: „Geht, sobald die App angehängt ist.“ |
| *Terminal* | Leseansicht | ja | – | nein: „Erst übernehmen, dann beenden“ | nein: „Im Terminal /rename tippen.“ |
| *Terminal*, in Desktop-App oder VS Code | Leseansicht mit Hinweis | nein | – | nein, dort beenden | nein, dort umbenennen |
| *nirgends* (in **Beendet**) | Leseansicht | – | ja | – | ja |
| unbekannt („–“) | lässt sich nicht öffnen | – | – | – | nein |

## Tastenkürzel

| Kürzel | Wo | Wirkung |
| --- | --- | --- |
| Cmd+N | Umgebungsfenster | Neue Session per Schnellstart |
| Cmd+Shift+N | Umgebungsfenster | Dialog „Neue Session“ |
| Alt-Klick auf **＋ Neue Session** | Raster | Dialog „Neue Session“ |
| Cmd+P | Umgebungsfenster | Datei suchen |
| Cmd+S | Umgebungsfenster | Datei der aktiven Hälfte speichern |
| Cmd+W | Jedes Fenster | Fenster schließen |
| Cmd+Q | App | App beenden, bei laufenden Sessions mit Rückfrage |
| Enter, Leertaste | Kachel, Explorer | Öffnen, Ordner auf- oder zuklappen |
| Pfeiltasten, Enter | Dateisuche, Startordner im Dialog | Treffer wählen und öffnen |
| Esc | Dateisuche, Dialoge, Popup | Schließen |
| Esc | Leseansicht, Datei-Vorschau | Zurück ins Raster, in einer Hälfte: diese Hälfte schließen; bei ungespeicherten Änderungen mit Rückfrage |
| Esc | Rückfrage „Speichern, Verwerfen, Abbrechen“ | Abbrechen |

Im Vollbild-Terminal gehen alle Tasten an `claude`, auch Esc. Zurück geht es dort über **◀ Raster**.
