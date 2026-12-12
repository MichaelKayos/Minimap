# User Flows

Stand: 4. Dezember 2026 (nach den Plänen für Windows, Mehrsprachigkeit und Feinschliff). Die Texte stehen so, wie die deutsche Oberfläche sie zeigt; die englische hat dieselben Abläufe. Die Begriffe *Umgebung*, *Session*, *Status*, *Ort*, *Übernehmen*, *Fortsetzen* und *Beenden* stehen im [Glossar](../GLOSSARY.md).

Die Tastenkürzel sind für macOS angegeben. Unter Windows gilt Ctrl statt Cmd; Abweichungen stehen in der [Tabelle der Kürzel](#tastenkürzel).

## Sitemap

```mermaid
flowchart TD
    launch(["App-Start"]) --> start["Startseite"]
    launch -. "im Hintergrund" .-> check["Unten rechts: Claude Code wird geprüft …"]
    check -- "claude fehlt oder ist zu alt" --> warning["Unten rechts: Claude Code nicht verfügbar"]
    warning -. "Klick" .-> hint["Dialog: Claude Code ist nicht bereit"]
    hint -- "Erneut prüfen" --> check

    start -- "Karte, Ordner öffnen oder Ordner wechseln" --> env
    env -. "Logo in der Kopfzeile oder Datei › Startseite" .-> start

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
        newview["Aufbau im Vollbild"]
        ended["Liste Beendet"]
        archive["Liste Archiv"]
        preview["Datei-Vorschau"]
        split["Geteilte Ansicht: zwei Hälften"]

        raster -- "Kachel, Ort App oder Hintergrund" --> terminal
        raster -- "Kachel, Ort Terminal oder nirgends" --> reading
        raster -- "Neue Session / Cmd+N" --> newview
        raster -- "Beendet (n)" --> ended
        raster -- "Archiv" --> archive
        ended -- "Titel" --> reading
        reading -- "nach /bg oder Fortsetzen" --> terminal
        newview -- "das Bild steht" --> terminal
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

Durchgezogene Pfeile wechseln die Ansicht. Gestrichelte Pfeile öffnen einen Dialog oder ein anderes Fenster. Aus jeder Ansicht im Hauptbereich führt **← Raster** zurück ins Raster.

## Übersicht der Ansichten

| Ansicht | Wie du hinkommst | Wie du sie verlässt |
| --- | --- | --- |
| Statusbereich unten rechts | Solange nach dem Start noch etwas geprüft oder geladen wird | Verschwindet von selbst |
| Dialog „Claude Code ist nicht bereit“ | Warnung **Claude Code nicht verfügbar** unten rechts, oder eine Session starten oder fortsetzen, solange Claude Code fehlt | **Erneut prüfen** (bei Erfolg), **Schließen**, Esc |
| Startseite | App-Start, Logo in der Kopfzeile (Tooltip „Startseite“), **Datei › Startseite**, Klick aufs Dock ohne offenes Fenster | Eine Umgebung öffnen |
| Umgebungsfenster | Karte auf der Startseite, **Ordner öffnen**, **Ordner wechseln** | Fenster schließen oder Ordner wechseln |
| Raster | Standard im Umgebungsfenster, **← Raster** | Etwas anderes öffnen |
| Vollbild-Terminal | Kachel mit Ort *App* oder *Hintergrund*, nach dem Aufbau | **Raster**, Cmd+Shift+G. Esc geht hier ans Terminal, nicht an die App |
| Leseansicht | Kachel mit Ort *Terminal* oder *nirgends*, Titel in **Beendet** | **← Raster** oder Esc |
| Aufbau einer Session | Schnellstart, **Starten** im Dialog, eine Session öffnen | Wird zum Terminal, sobald das Bild steht. Sonst **Raster** |
| Liste „Beendet“ | **Beendet (n)** im Raster | **← Raster** |
| Liste „Archiv“ | **Archiv (n)** im Raster | **← Raster** |
| Datei-Vorschau | Datei im Explorer, Treffer der Dateisuche | **← Raster**, Esc, ✕ in einer Hälfte |
| Geteilte Ansicht | Datei oder Kachel an den Rand ziehen | ✕ an einer Hälfte, **← Raster** |
| Dialog „Neue Session“ | **Mit Optionen**, Alt-Klick auf **Neue Session**, Cmd+Shift+N | **Abbrechen**, Esc, **Starten** |
| Dialog „Session umbenennen“ | ✎ oder Rechtsklick › **Umbenennen** | **Abbrechen**, Esc, **Umbenennen** |
| Dialog „Session übernehmen“ | **Übernehmen** in der Leseansicht | **Abbrechen**, Esc |
| Popup „Session daneben öffnen“ | **Daneben**, Cmd+Shift+D | Esc, Klick daneben, Kachel herausziehen |
| Dateisuche | Lupe im Explorer, Cmd+P | Esc, Klick daneben, Treffer öffnen |

## 1. App starten

1. Die App öffnet die Startseite, sobald sie weiß, welches Fenster was zeigt; bis dahin steht nur „Minimap wird geöffnet …“ da. Projekte, Explorer und Dateien gehen sofort.
2. Im Hintergrund prüft der Hauptprozess `claude`. Solange steht unten rechts „Claude Code wird geprüft …“ (und auf der Startseite danach „Sessions werden geladen …“, bis die Karten ihre Zahlen haben). Die Prüfung stellt in dieser Reihenfolge fest:
   - ob es den Befehl `claude` gibt,
   - ob `claude agents --json` eine Liste liefert,
   - ob `claude attach` unterstützt wird.
3. Schlägt ein Schritt fehl, steht unten rechts die Warnung **Claude Code nicht verfügbar**. Ein Klick öffnet den Dialog „Claude Code ist nicht bereit“ mit dem Problem und dem passenden Befehl zum Installieren oder Aktualisieren (`claude update`), mit **Kopieren** und **Hilfe zur Installation**. **Erneut prüfen** wiederholt die Prüfung; gelingt sie, verschwinden Dialog und Warnung in allen Fenstern.
4. Solange die Prüfung läuft oder gescheitert ist, ist jeder Einstieg in eine neue Session aus (Karte, Menü und Kürzel, Dialog, Vorlagen, Session-Baum, Explorer, Board, die Haken „Session starten“), ebenso **Fortsetzen**. Der Tooltip sagt warum, die Karte **Neue Session** sagt es als Wort. Alles andere geht weiter.
5. Ist die Prüfung einmal gelungen, gilt sie bis zum Beenden der App.

## 2. Startseite und Umgebung öffnen

1. Die Startseite zeigt einen Satz zur App, **Ordner öffnen** und darunter **Zuletzt geöffnet**, die neueste Umgebung zuerst. Braucht dich in einem Ordner eine Session, ist seine Karte gelb hervorgehoben und neben der Überschrift steht „1 Ordner braucht dich“ bzw. „N Ordner brauchen dich“. Ohne Einträge sagt ein leerer Kasten, was hier erscheinen wird und wie (Knopf oder Kürzel). Hinweise, Fehler und „Rückgängig“ stehen über der Liste.
   Mit Pfeil hoch/runter, Pos1 und Ende gehst du durch die Karten; Entf (unter macOS auch ⌫) entfernt die fokussierte Karte aus der Liste, mit „Rückgängig“.
2. Jede Karte zeigt Name, Pfad, Zahl der Sessions, einen zusammengefassten Status und wann du die Umgebung zuletzt geöffnet hast. Zahl und Status aktualisieren sich live.
3. Ein Klick auf eine Karte oder die Wahl eines Ordners über **Ordner öffnen** öffnet die Umgebung in einem eigenen Fenster. Die Startseite schließt sich danach.
4. Ist die Umgebung schon in einem Fenster offen, kommt dieses Fenster nach vorn. Ein zweites gibt es nicht.
5. Lässt sich der Ordner nicht lesen oder gibt es ihn nicht, erscheint „Dieser Ordner lässt sich nicht öffnen.“ Es öffnet sich nichts.
6. ✕ auf einer Karte (**Aus der Liste entfernen**) nimmt die Umgebung aus der Liste. Ein Hinweis bietet kurz **Rückgängig**. Der Ordner, seine Sessions und ein offenes Fenster bleiben; beim nächsten Öffnen steht sie wieder in der Liste.
7. Fehlt der Ordner einer Karte, steht dort „Ordner nicht gefunden“.

## 3. Ordner wechseln

1. **Ordner wechseln** steht unten im Explorer.
2. Nach der Wahl eines Ordners öffnet sich dessen Fenster, und das bisherige schließt sich. Ist der Zielordner schon offen, kommt sein Fenster nach vorn.
3. Bei Abbruch oder Fehler bleibt das Fenster, wie es ist. Derselbe Ordner noch einmal ändert nichts.
4. Sessions des geschlossenen Fensters laufen im Hintergrund weiter.

## 4. Fenster schließen und App beenden

- **Fenster schließen** (Cmd+W): ohne Rückfrage, außer eine Datei hat ungespeicherte Änderungen (Ablauf 18a). Sessions laufen im Hintergrund weiter. Unter macOS bleibt die App im Dock; ein Klick aufs Dock zeigt wieder die Startseite. Unter Windows beendet das letzte Fenster die App.
- **Minimap beenden** (Cmd+Q): Hat in einem Fenster eine Datei ungespeicherte Änderungen, fragt die App zuerst danach (Ablauf 18a); „Abbrechen“ lässt die App offen. Haben offene Umgebungen Sessions mit Status *läuft*, fragt die App „Minimap beenden? N Sessions arbeiten noch.“
  - **Im Hintergrund weiterlaufen lassen** (Standard): Die App endet, die Sessions laufen weiter.
  - **N laufende beenden**: Die App beendet genau diese Sessions und dann sich selbst. Solange steht „N Sessions werden beendet …“ im Fenstertitel. Scheitert eine, nennt die App sie, sagt „Minimap bleibt offen.“ und bleibt offen.
  - **Abbrechen** oder Esc: Die App bleibt offen.

Ohne Session mit Status *läuft* endet die App ohne Rückfrage. Sessions mit anderem Status laufen im Hintergrund weiter.

## 5. Raster

1. Oben steht je Status eine Zahl: *braucht dich*, *frei*, *läuft*. Ein Klick auf eine Zahl zeigt nur diese Sessions, ein zweiter wieder alle. Rechts davon **Beendet (n)** und **Archiv (n)**.
2. Die erste Kachel ist **Neue Session** mit **Mit Optionen** darunter. Danach folgen die Sessions, sortiert nach Status: *braucht dich*, *frei*, *läuft*, dann Sessions mit unbekanntem Status. Innerhalb eines Status bleibt die Startreihenfolge.
3. Archivierte Sessions und beendete Sessions ohne Ort stehen nicht im Raster, sondern in **Archiv** und **Beendet**.
4. Jede Kachel zeigt Titel mit ✎, Status als Wort und Farbe, Modell (kurz, ohne „claude-“; ganz im Tooltip), letzte Aktivität, die letzte Nachricht, ihre Subagents und unten die Herkunft. Ohne Subagents und ohne bekannte Herkunft fehlt die Angabe, statt „keine Subagents“ oder „–“ zu zeigen. Bei *braucht dich* pulsiert der Rahmen in Amber, bei *läuft* in Blau. *Frei* hat einen ruhigen grünen Rahmen. Bittet das System um weniger Bewegung, bleiben die Rahmen statisch.
5. In der Mitte der Kachel steht je nach Ort:
   - ein kleines Live-Terminal, nur zum Zusehen, bei Sessions, die in diesem Fenster angehängt sind. Sessions im *Hintergrund* hängt die App dafür von selbst an. Unter Windows höchstens zwei zugleich, die sichtbaren Kacheln zuerst; bis eine Kachel dran ist, zeigt sie „Wartet auf Verbindung …“. Solange sie sich aufbaut, steht dort der laufende Schritt (siehe 8),
   - „In einem anderen Fenster offen.“,
   - „Läuft in der Claude-Desktop-App. Hier nur zum Lesen.“ (oder „in VS Code“),
   - beim Ort *Terminal* der Hinweis, dort `/bg` zu tippen,
   - beim Ort *nirgends* die letzten Nachrichten oder „Kein Verlauf vorhanden.“

## 6. Session öffnen

1. Klick, Enter oder Leertaste auf eine Kachel. Ist der Ort noch unbekannt, lässt sie sich nicht öffnen.
2. Ort *App* oder *Hintergrund*: Die Session öffnet sich im Vollbild. Ist ihr Terminal noch nicht angehängt, zeigt der Rahmen erst die letzten beiden Schritte des Aufbaus (siehe 8), dann das Terminal. Darin läuft das normale `claude`. Ist die Session in einem anderen Fenster offen, kommt jenes Fenster nach vorn.
3. Ort *Terminal* oder *nirgends*: Die Leseansicht öffnet sich.
4. Über der Session stehen **Raster** und der Session-Wechsel. Bei ausreichend Platz führen bis zu zwei benannte Schnellwechsel direkt zu anderen Sessions. Wartende Sessions stehen zuerst. **Sessions** zeigt, wie viele andere Sessions gerade deine Aufmerksamkeit brauchen. Im Menü sind die Sessions nach Status gruppiert und bei wartenden Sessions steht die letzte Nachricht. Der Wechsel bleibt auch in der Leseansicht und Datei-Vorschau verfügbar.
5. Die Session-Kopfzeile zeigt Titel, Status, Modell, Ort, Subagents und die verfügbaren Aktionen. Das Terminal darunter behält seine eigene Darstellung.
6. Scheitert das Anhängen vor dem ersten Bild, steht die Meldung am Schritt, mit **Erneut versuchen**. Später steht sie im Terminal: „Öffnen nicht möglich: …“ oder „„claude attach“ wurde beendet (Code n).“
7. Bricht die Verbindung ab (unter Windows, wenn der PTY-Helfer endet), steht im Terminal „Die Terminalverbindung ist abgebrochen.“ Die App verbindet jedes Terminal einmal von selbst neu und sagt einmal je Fenster: „Die Verbindung zu den Terminals war kurz weg. Minimap verbindet sie neu, die Sessions liefen weiter.“ Klappt das nicht, bietet das Vollbild **Neu verbinden**.

## 7. Leseansicht

1. Zeigt den Verlauf der Session als Markdown, mit Syntaxfarben und Zeilennummern in Code-Blöcken. Werkzeuge und Subagents stehen als eigene, kurze Zeilen dazwischen.
2. Neue Nachrichten erscheinen live. Wer weiter oben liest, behält seine Stelle.
3. Je nach Session bietet die Kopfzeile **Übernehmen** oder **Fortsetzen**.
4. Läuft die Session in der Claude-Desktop-App oder in VS Code, erklärt ein Hinweis, dass Übernehmen nur aus einem Terminal mit `/bg` geht.

## 8. Neue Session starten

**Schnellstart**
1. Klick auf **Neue Session** oder Cmd+N. Der Schnellstart nimmt die Wahl, die du zuletzt im Dialog getroffen hast.
2. Sofort steht das Vollbild mit Kopfzeile: Status „startet“, Name „Neue Session“ oder der Name aus dem Dialog. Im Raster steht die Kachel der neuen Session schon an ihrem Platz, mit dem laufenden Schritt als einer Zeile.
3. Auf der Fläche des Terminals erscheinen die Schritte des Aufbaus, jeder mit Zustand (offen, läuft, erledigt, gescheitert):

   | Schritt, laufend | fertig | Beginnt, wenn |
   | --- | --- | --- |
   | „Startordner wird geprüft“ | „Startordner geprüft“ | Klick |
   | „Session wird gestartet“ | „Session gestartet“ | `claude --bg` läuft |
   | „Session wird gesucht“ | „Session gefunden“ | Minimap sucht die volle ID |
   | „Terminal wird verbunden“ | „Terminal verbunden“ | die PTY startet |
   | „Claude Code wird geladen“ | „Bereit“ | erste Ausgabe von `claude` |

   Läuft ein Schritt länger als 1 s, steht seine Dauer dabei. Nach 8 s kommt „Das dauert länger als üblich.“ Startet der Hintergrund-Dienst von Claude Code erst, heißt der letzte Schritt „Hintergrund-Dienst startet“; weckt Claude Code eine ruhende Session, „Session wird geweckt“.
4. Sobald das Bild steht, blendet die Liste aus und das Terminal ein. Rahmen und Kopfzeile bleiben, wo sie sind. Bittet das System um weniger Bewegung, gibt es kein Überblenden und keinen drehenden Kreis.
5. Was du vorher tippst, sammelt die App („Schon getippt“) und gibt es danach als Eingefügtes an die Session.

Eine vorhandene Session öffnen zeigt dieselbe Ansicht, nur mit den letzten beiden Schritten.

**Mit Optionen**
1. **Mit Optionen**, Alt-Klick auf **Neue Session** oder Cmd+Shift+N öffnet den Dialog „Neue Session“.
2. Felder:
   - **Startordner**: Suche über alle Ordner der Umgebung, mit Pfeiltasten und Enter. Die ganze Umgebung steht als „Name (ganzer Ordner)“ in der Liste.
   - **Modell** und **Aufwand (Effort)**, je mit „Standard“ oder „Standard – jetzt …“, wenn die Einstellungen von Claude Code einen Wert setzen.
   - **Berechtigungsmodus**: jeder Modus mit Namen und einer Zeile, was er tut. Der Modus ohne jede Rückfrage ist eigens markiert. Weicht die gemerkte Wahl vom Standard ab, setzt **Zurücksetzen** sie zurück.
   - **Name** und **Erste Nachricht**, je „(optional)“.
3. **Starten** (oder das angezeigte Kürzel mit Enter) startet wie der Schnellstart, **Abbrechen** oder Esc schließt. Ein Klick neben den Dialog schließt ihn nicht.

**Wenn der Start scheitert**
- Die Meldung steht an dem Schritt, der scheiterte, etwa „Session konnte nicht gestartet werden“, mit dem Grund und **Erneut versuchen**. Die Kachel im Raster zeigt dasselbe. Es öffnet sich keine andere Seite.
- Verlangt Claude Code zuerst eine Bestätigung (Vertrauen in den Startordner oder „ohne jede Rückfrage“), startet die App die Session noch einmal in einem Terminal im selben Rahmen. Claude Code fragt dort selbst; du antwortest dort, danach startet die Session von selbst. Lehnst du ab, stehen am Schritt **In Minimap bestätigen** und **Erneut versuchen**.

## 9. Fremde Session übernehmen

Nur für eine Session mit Ort *Terminal*, die nicht in der Desktop-App oder VS Code läuft.

1. Kachel anklicken: Die Leseansicht öffnet sich.
2. **Übernehmen** öffnet den Dialog „Session übernehmen“. Er erklärt, im anderen Terminal `/bg` zu tippen oder bei leerer Eingabe ← zu drücken. **Kopieren** legt `/bg` in die Zwischenablage.
3. Sobald die Session im Hintergrund läuft, wechselt die Leseansicht von selbst ins Vollbild-Terminal der App.

## 10. Session fortsetzen

Nur für eine beendete Session (Ort *nirgends*).

1. **Fortsetzen** in der Leseansicht, in der Liste **Beendet** oder im Rechtsklick-Menü.
2. Der Knopf zeigt „Wird fortgesetzt …“. Danach öffnet sich das Vollbild-Terminal, wenn du die Session gerade ansiehst.
3. Scheitert es, steht dort „Fortsetzen nicht möglich: …“, etwa weil der Arbeitsordner fehlt oder die Session inzwischen in einem Terminal läuft.

## 11. Session beenden

Nur für Sessions mit Ort *App* oder *Hintergrund*.

1. **Beenden** in der Kopfzeile, ■ auf der Kachel oder im Rechtsklick-Menü.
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

- **Beendet (n)** zeigt beendete Sessions, die nicht archiviert sind: Titel (öffnet die Leseansicht), ✎ und **Fortsetzen**. Der Knopf ist bei 0 abgeblendet.
- **Archiv** zeigt die Titel archivierter Sessions, ohne Aktionen.

## 15. Subagents

Die Kachel zeigt die Subagents einer Session mit Name und Subagent-Status (*läuft*, *fertig*, *unbekannt*), live; ohne Subagents fehlt die Liste. Im Vollbild nennt die Kopfzeile ihre Zahl („2 Subagents“), Namen und Status stehen im Tooltip. Ohne Subagents fehlt die Angabe dort ganz.

## 16. Explorer

1. Der Explorer steht links neben dem Hauptbereich: Ordner zuerst, dann Dateien, nach Namen sortiert. Symbole zeigen den Dateityp. Versteckte Dateien und Ordner bleiben sichtbar und sind ausgegraut; ihr Tooltip nennt sie „Versteckt“. In einem schmalen Fenster öffnet der Explorer über die Kopfzeile als Schublade, der Fokus steht gleich im Baum.
2. Klick, Enter oder Leertaste auf einen Ordner klappt ihn auf oder zu. Mit den Pfeiltasten, Bild auf/ab, Pos1 und Ende bewegst du dich im Baum; wer Buchstaben tippt, springt zum ersten Eintrag mit diesem Anfang (derselbe Buchstabe mehrmals: zum nächsten). **Alle zuklappen** schließt alle Ordner.
3. Klick auf eine Datei öffnet die Datei-Vorschau, in einer geteilten Ansicht in der aktiven Hälfte.
4. Verweise tragen ein eigenes Symbol (vorgelesen als „Verweis“). Ein Verweis auf ein Ziel außerhalb der Umgebung lässt sich weder öffnen noch ziehen.
5. Neue, geänderte und gelöschte Einträge erscheinen von selbst.
6. Unten im Explorer steht, bis du zum ersten Mal etwas aus dem Baum ziehst, der Hinweis „Dateien in eine offene Session oder ein Ticket ziehen.“, darunter **Ordner wechseln**.

**Rechtsklick auf einen Eintrag** (auch Umschalt+F10 oder die Kontextmenü-Taste)
- **In Session einfügen**: setzt `@pfad` in das Terminal der aktiven Hälfte, ohne abzuschicken. Nur aktiv, wenn dort ein bedienbares Terminal offen ist.
- **Daneben öffnen** (nur Dateien): öffnet die Datei in der zweiten Hälfte, wie das Ziehen an den rechten Rand. Ist schon geteilt, ersetzt sie den Inhalt der zweiten Hälfte. Zeigt der Hauptbereich nichts, öffnet sie sich dort.
- **Im Standardprogramm öffnen**
- **Im Finder zeigen** (Windows: **Im Datei-Explorer zeigen**)
- **Pfad kopieren**: kopiert den Pfad relativ zur Umgebung.

## 16a. Seitenleiste und Session-Baum

1. Oben in der Seitenleiste schaltet **Explorer | Sessions** zwischen Datei-Baum und Session-Baum um, rechts daneben steht **Alle zuklappen** für den offenen Reiter. Den zuletzt gewählten Reiter merkt sich die Seitenleiste je Ordner, auch über einen Neustart. Cmd+Shift+E öffnet den Explorer, Cmd+Shift+S die Sessions, beide mit dem Fokus im Baum.
2. Im Reiter **Sessions** stehen die Sessions des Ordners als Baum: Feature und Ticket als Überschriften (hat ein Feature nur ein Ticket, eine gemeinsame „Feature › Nummer Titel“), darunter die Sessions des Tickets; Sessions ohne Ticket unter **Ohne Ticket**. Eine Session, die eine andere mit `claude --bg` gestartet hat, trägt diese eingerückt unter sich. Archivierte Sessions fehlen; beendete der letzten sieben Tage ohne laufende Nachkommen stehen je Ebene in einer Zeile „n beendet“, die sich aufklappen lässt.
3. Jede Session-Zeile zeigt den Titel und rechts den Status-Punkt; das Status-Wort steht im Tooltip (nach 500 ms, auch bei Tastaturfokus) mit Zahl der Subagents und letzter Nachricht. Überschriften tragen einen amber Punkt, wenn darunter eine Session dich braucht.
4. Klick oder Enter auf eine Session öffnet sie im Vollbild, aus jeder Ansicht; die offene ist markiert. Im schmalen Fenster schließt sich danach die Schublade. Klick auf den Pfeil klappt, Klick auf einen Ticket-Titel öffnet das Ticket im Board. Lässt sich eine Session nicht öffnen, nennt die Zeile den Grund mit **Erneut versuchen**.
5. Tastatur im Baum: ↑ ↓, ← → (zuklappen, zur Überschrift, aufklappen), Pos1/Ende, `*` klappt die Geschwister auf, Buchstaben springen, `/` springt ins Suchfeld.
6. **Session suchen** filtert den Baum nach Titeln; passende Sessions stehen mit ihren Überschriften, alles aufgeklappt, Treffer markiert. Passt ein Ticket (Nummer, Titel) oder Feature, erscheinen alle seine Sessions. ↓ geht in den Baum, Enter öffnet den ersten Treffer, Esc leert das Feld. Cmd+F mit dem Fokus in der Seitenleiste springt ins Feld.
7. Rechtsklick, Umschalt+F10 oder die Menütaste öffnen das Kontextmenü. Session: **Öffnen**, **Daneben öffnen**, **Umbenennen …**, **Archivieren**, **Ticket öffnen** (nur mit Ticket), **Beenden …** (fragt wie an der Kachel) bzw. **Fortsetzen**. Ticket: **Ticket öffnen**, **Neue Session zum Ticket …**, **Aufklappen**/**Zuklappen**. Feature und **Ohne Ticket**: **Aufklappen**/**Zuklappen**. Pfeiltasten, Pos1/Ende und Buchstaben gehen durchs Menü; Esc und Tab schließen es.
8. Am rechten Rand der Seitenleiste ändert ein Griff die Breite: ziehen, ← → (mit Umschalt größer), Pos1/Ende für Minimum und Maximum, Enter oder Doppelklick für den Standard (252 px). Die Breite gilt für beide Reiter, alle Ordner und Fenster und bleibt über einen Neustart. Im schmalen Fenster gibt es keinen Griff; die Schublade nimmt die gemerkte Breite.

## 17. Datei suchen

1. Lupe im Explorer oder Cmd+P öffnet die Suche über alle Dateinamen der Umgebung, auch in `.git` und `node_modules`. Über einem Dialog öffnet sie sich nicht.
2. Die Suche findet Buchstaben in ihrer Reihenfolge, auch verteilt. Teile mit Leerzeichen dürfen in beliebiger Reihenfolge passen. Treffer im Dateinamen und an Wortanfängen stehen weiter oben. Treffer aus `.git` und `node_modules` stehen hinter allen anderen.
3. Pfeiltasten wählen, Enter oder Klick öffnet. Die Datei erscheint in der Vorschau, und der Baum klappt bis zu ihr auf und scrollt hin.
4. Esc schließt nur die Suche.

## 18. Datei-Vorschau

1. Die Kopfzeile zeigt **← Raster**, Dateiname (mit `*`, solange es ungespeicherte Änderungen gibt), Pfad, bei Markdown und HTML **Gerendert** und **Quelltext**, dazu **Daneben**, **⋯** und in einer Hälfte ✕. **⋯** öffnet dasselbe Menü wie der Rechtsklick im Explorer: **In Session einfügen**, **Im Standardprogramm öffnen**, **Im Finder zeigen** (Windows: **Im Datei-Explorer zeigen**), **Pfad kopieren**.
2. Text und Code erscheinen mit Syntaxfarben, wo die Sprache bekannt ist, und mit Zeilennummern. Die Nummern bleiben beim waagerechten Scrollen stehen und kommen beim Kopieren nicht mit.
3. Markdown erscheint gerendert, ohne Zeilennummern. Links ins Netz öffnen den Browser. Bilder aus dem Netz lädt die App nicht.
4. HTML-Dateien (`.html`, `.htm`) erscheinen gerendert wie im Browser, mit laufenden Skripten, in einem abgeschotteten Rahmen: ohne Netz, ohne Nachbardateien (`style.css` daneben lädt nicht), ohne Zugriff auf die App. Will die Seite einen Link nach außen öffnen, auch mit `target="_blank"`, erscheint darüber die Leiste „Die Seite möchte *Adresse* öffnen.“ mit **Im Browser öffnen** und **Schließen**; erst der Knopf öffnet den Browser. **Quelltext** zeigt den Code mit Farben. Über 20 MB: „Keine Vorschau“, der Quelltext zeigt den Anfang. Liegt der Fokus im Rahmen, holt ein Klick außerhalb Esc und die übrigen Tasten zurück.
5. Bilder (png, jpg, gif, svg, webp) bis 20 MB erscheinen als Bild.
6. Sonderfälle:
   - Text über 1 MB: nur der Anfang, mit Hinweis und **Im Standardprogramm öffnen**.
   - Binärdateien, PDFs, größere Bilder: „Keine Vorschau“ und **Im Standardprogramm öffnen**.
   - Datei fehlt, Verweis nach außen, nicht lesbar: „Keine Vorschau“ mit Grund, ohne Knopf.
7. Ändert sich die Datei, lädt die Vorschau von selbst neu.
8. Esc führt im Vollbild zurück ins Raster und schließt in einer geteilten Ansicht nur diese Hälfte. Bei ungespeicherten Änderungen kommt vorher die Rückfrage (Ablauf 18a).

## 18a. Datei bearbeiten

1. Text und Code sind in der Vorschau sofort bearbeitbar: Klick setzt die Schreibmarke, Tippen ändert den Text. Syntaxfarben und Zeilennummern bleiben. Bei Markdown ist **Gerendert** nur zum Lesen, **Quelltext** bearbeitbar; beim Umschalten geht nichts verloren, **Gerendert** zeigt den ungespeicherten Stand.
2. Nur lesbar sind gekürzte große Dateien (Hinweis im Banner), Dateien ohne Vorschau und Verweise nach außen.
3. Ein `*` hinter dem Dateinamen zeigt ungespeicherte Änderungen. **Cmd+S** (oder **Datei › Speichern**) speichert die aktive Hälfte; danach verschwindet das `*`. Macht man die Änderung von Hand rückgängig, verschwindet es ebenfalls.
4. Zeilenenden, BOM, der abschließende Zeilenumbruch und die Rechte der Datei bleiben erhalten. Scheitert das Speichern, nennt ein roter Hinweis den Grund; `*` und Text bleiben. Die Datei ist dabei zu jedem Zeitpunkt der alte oder der neue Stand: Die App schreibt in eine Temp-Datei daneben und ersetzt die Datei durch sie, wie Board, Canvas und Einrichtung. Ein harter Verweis auf die Datei zeigt danach auf den alten Stand (bewusst so gewählt, `dateien/25`).
5. **Verlassen mit ungespeicherten Änderungen:** Bei Esc, **◀ Raster**, einer anderen Datei oder Session in derselben Hälfte, ✕, **Neue Session**, Umgebung wechseln oder schließen, Fenster schließen und Cmd+Q fragt die App: **Speichern**, **Verwerfen**, **Abbrechen** (Esc im Dialog = Abbrechen). Speichern geht erst weiter, wenn es gelang. Mehrere geänderte Dateien fragt die App nacheinander. Bei Cmd+Q kommt diese Rückfrage vor der zu den laufenden Sessions. Ohne ungespeicherte Änderungen fragt die App nie.
6. **Datei ändert sich von außen:** Ohne `*` lädt die Vorschau still nach. Mit `*` bleibt der eigene Text, und ein Hinweis „Die Datei wurde außerhalb geändert.“ bietet **Neu laden** und **Meine Fassung behalten**. Speichern über eine geänderte Datei fragt mit **Überschreiben** nach. Wird die Datei gelöscht oder unbearbeitbar, bleibt der Text, und ein Hinweis sagt es; Speichern legt eine gelöschte Datei neu an.
7. **Datei › Automatisch speichern** (aus, solange man es nicht einschaltet; gilt für die ganze App und bleibt über den Neustart): Eine Sekunde nach der letzten Eingabe speichert die App von selbst, beim Verlassen sofort und ohne Rückfrage. Scheitert es, kommt eine Meldung, und beim Verlassen fragt die App doch. Bei einer Änderung von außen pausiert es, bis man im Hinweis gewählt hat.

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
1. **Daneben** oder **Gehe zu › Daneben öffnen …** (Cmd+Shift+D) öffnet das Popup „Session daneben öffnen“ mit den Kacheln. Die schon offene Session und Sessions mit unbekanntem Ort sind abgeblendet.
2. Wähle eine Kachel und dann die gewünschte Seite. Du kannst die Kachel auch an einen Rand ziehen. Beim Ziehen verschwindet das Popup und die Randzonen erscheinen.
3. Die Session öffnet sich in der gewählten Hälfte als Terminal bei Ort *App* oder *Hintergrund*, sonst als Leseansicht.

**In der geteilten Ansicht arbeiten**
- Ein Klick in eine Hälfte macht sie aktiv. Nur die aktive Hälfte bekommt Tastatur, **In Session einfügen** und neu geöffnete Dateien.
- Ziehe den Teiler stufenlos zwischen 15 % und 85 % oder verschiebe ihn mit den Pfeiltasten. Jede neue Teilung beginnt bei 50/50. In einem schmalen Fenster liegen die Hälften untereinander.
- Der Session-Wechsel ersetzt die aktive Hälfte. Wenn die gewählte Session schon daneben geöffnet ist, wird diese Hälfte aktiv.
- ✕ schließt eine Hälfte, die andere füllt wieder den Hauptbereich. **← Raster** schließt beide.
- Mehr als zwei Hälften gibt es nicht: Bei geteilter Ansicht ist **Daneben** abgeblendet, und Randzonen erscheinen nicht.

## 21. Sprache

1. **Ansicht › Sprache** (macOS: **Darstellung › Sprache**) bietet „Wie das System“, „Deutsch“ und „English“.
2. Die Wahl gilt sofort, ohne Neustart: Menü, offene Fenster, neue Fenster. Meldungen, die schon dastehen, bleiben in der alten Sprache.
3. Die App merkt sich die Wahl über einen Neustart. „Wie das System“ folgt der Sprache von macOS oder Windows; ist sie nicht Deutsch, gilt Englisch.

## 22. Tasten im Terminal unter Windows

Im Vollbild-Terminal gelten unter Windows die Tasten von Windows Terminal und VS Code:

- Strg+V fügt Text der Zwischenablage ein. Liegt dort nur ein Bild, liest Claude Code es selbst, wie mit Alt+V.
- Strg+C kopiert, wenn Text markiert ist. Sonst geht es an `claude` und bricht ab oder leert die Eingabe. Strg+Umschalt+C kopiert nur.
- Umschalt+Enter macht eine neue Zeile in der Eingabe, ohne abzuschicken.
- `claude` nutzt die Maus. Text markierst du mit Umschalt+Ziehen.
- Rechtsklick kopiert eine Markierung, ohne Markierung fügt er ein.
- Dateien und Ordner aus dem Datei-Explorer von Windows aufs Terminal ziehen fügt ihre Pfade ein (siehe 19).

AltGr-Zeichen und Akzent-Tasten fasst die App nicht an. Unter macOS gelten Cmd+C und Cmd+V.

## Aktionen nach Ort

| Ort | Öffnet als | Übernehmen | Fortsetzen | Beenden | Umbenennen |
| --- | --- | --- | --- | --- | --- |
| *App* | Vollbild-Terminal (oder das andere Fenster) | – | – | ja, unter Windows mit Rückfrage, sonst bei *läuft* | nur bei *frei* |
| *Hintergrund* | Vollbild-Terminal | – | – | ja, Rückfrage bei *läuft* | nein: „Geht, sobald die App angehängt ist.“ |
| *Terminal* | Leseansicht | ja | – | nein: „Erst übernehmen, dann beenden“ | nein: „Im Terminal /rename tippen.“ |
| *Terminal*, in Desktop-App oder VS Code | Leseansicht mit Hinweis | nein | – | nein, dort beenden | nein, dort umbenennen |
| *nirgends* (in **Beendet**) | Leseansicht | – | ja | – | ja |
| unbekannt | lässt sich nicht öffnen | – | – | – | nein |

## Tastenkürzel

Die Kürzel aus dem Menü stehen auch in den Tooltips der Knöpfe. Sie kommen aus dem Befehls-Register (`src/shared/app-menu-commands.ts`, `src/shared/commands.ts`).

| macOS | Windows | Menü | Wo | Wirkung |
| --- | --- | --- | --- | --- |
| Cmd+N | Ctrl+N | Datei | Umgebungsfenster | Neue Session per Schnellstart |
| Cmd+Shift+N | Ctrl+Shift+N | Datei | Umgebungsfenster, auch aus dem Terminal | Dialog „Neue Session“ |
| Cmd+P | Ctrl+P | Datei | Umgebungsfenster | Datei suchen |
| Cmd+O | Ctrl+Shift+O | Datei | Jedes Fenster, auch aus dem Terminal | Ordner öffnen (wie **Ordner wechseln**) |
| Cmd+S | Ctrl+S | Datei | Umgebungsfenster | Datei der aktiven Hälfte speichern |
| Cmd+Shift+G | Ctrl+Shift+G | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Zurück zum Raster |
| Cmd+Shift+E | Ctrl+Shift+E | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Seitenleiste: Reiter **Explorer**, Fokus in den Baum; im schmalen Fenster öffnet die Schublade |
| Cmd+Shift+S | Ctrl+Shift+S | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Seitenleiste: Reiter **Sessions**, Fokus in den Session-Baum; im schmalen Fenster öffnet die Schublade. Ersetzt „Session wechseln“ |
| Cmd+Shift+A | Ctrl+Shift+A | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Nächste Session, die dich braucht, reihum in der Folge des Rasters; ist der Reiter **Sessions** offen, klappt der Baum bis zu ihr auf |
| Cmd+Shift+D | Ctrl+Shift+D | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Daneben öffnen: Popup „Session daneben öffnen“ |
| Cmd+Shift+U | Ctrl+Shift+U | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Aktives Feld unten teilen (Cmd+Shift+D teilt rechts) |
| Cmd+Shift+M | Ctrl+Shift+M | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Aktives Feld vorübergehend vergrößern und zurück |
| Cmd+Shift+W | Ctrl+Shift+W | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Aktives Feld schließen, bei ungespeicherten Änderungen mit Rückfrage |
| Cmd+Alt+Pfeil | Ctrl+Alt+Pfeil | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Nachbarfeld in Pfeilrichtung aktiv machen; ein vergrößertes Feld stellt die Anordnung zuerst wieder her; die App sagt das neue Feld an („Feld 2 von 4: Titel, Status“) |
| Cmd+W | Ctrl+W | Datei | Jedes Fenster; unter Windows nicht aus dem Terminal | Fenster schließen |
| Cmd+Q | – | Minimap | App | App beenden, bei laufenden Sessions mit Rückfrage |
| Alt-Klick auf **Neue Session** | Alt-Klick | – | Raster | Dialog „Neue Session“ |
| Enter, Leertaste | Enter, Leertaste | – | Kachel, Explorer | Öffnen, Ordner auf- oder zuklappen |
| Pfeiltasten, Pos1, Ende | dieselben | – | Raster, Fokus auf einer Kachel | Zur Kachel daneben, darüber oder darunter, zur ersten oder letzten |
| Umschalt+F10, Kontextmenü-Taste | dieselben | – | Explorer | Menü des Eintrags |
| Pfeiltasten, Enter | dieselben | – | Dateisuche, Startordner im Dialog | Treffer wählen und öffnen |
| Esc | Esc | – | Dateisuche, Dialoge, Popup | Schließen |
| Esc | Esc | – | Leseansicht, Datei-Vorschau | Ein vergrößertes Feld wiederherstellen, sonst zurück ins Raster, ohne Rückfrage; die Anordnung bleibt. Esc schließt nie ein Feld |
| Esc | Esc | – | Rückfrage „Speichern, Verwerfen, Abbrechen“ | Abbrechen |

Im Fenster der Startseite sind **Neue Session**, **Datei suchen**, **Speichern** und alles unter **Gehe zu** aus.

Im Vollbild-Terminal gehen die übrigen Tasten an `claude`, auch Esc, Ctrl+N, Ctrl+P, Ctrl+S, Ctrl+O und Ctrl+W. Unter Windows nimmt Ctrl+Shift mit einem Buchstaben aus der Tabelle `claude` nichts weg: Das Terminal schickt dafür dasselbe Zeichen wie für Ctrl mit dem Buchstaben, und das bleibt bei `claude`. Darum öffnet unter Windows Ctrl+Shift+O den Ordner, denn Ctrl+O zeigt in Claude Code das Transcript.
