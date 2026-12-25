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
        search["Suche mit „Dateien“ (Cmd+P)"]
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
| Vollbild-Terminal | Kachel mit Ort *App* oder *Hintergrund*, nach dem Aufbau | **Raster**, Cmd+Shift+R. Esc geht hier ans Terminal, nicht an die App |
| Leseansicht | Kachel mit Ort *Terminal* oder *nirgends*, Titel in **Beendet** | **← Raster** oder Esc |
| Aufbau einer Session | Schnellstart, **Starten** im Dialog, eine Session öffnen | Wird zum Terminal, sobald das Bild steht. Sonst **Raster** |
| Liste „Beendet“ | **Beendet (n)** im Raster | **← Raster** |
| Liste „Archiv“ | **Archiv (n)** im Raster | **← Raster** |
| Datei-Vorschau | Datei im Explorer, Treffer der Suche | **← Raster**, Esc, ✕ in einer Hälfte |
| Geteilte Ansicht | Datei oder Kachel an den Rand ziehen | ✕ an einer Hälfte, **← Raster** |
| Tab | Leiste über dem Hauptbereich: loser Tab beim Öffnen, „+“, Cmd+T, Cmd+Klick oder **In neuem Tab öffnen** (Abschnitt 20a) | ✕, Mittelklick, Cmd+W, anderer Tab |
| Dialog „Neue Session“ | **Mit Optionen**, Alt-Klick auf **Neue Session**, Cmd+Shift+N | **Abbrechen**, Esc, **Starten** |
| Dialog „Session umbenennen“ | ✎ oder Rechtsklick › **Umbenennen** | **Abbrechen**, Esc, **Umbenennen** |
| Popup „Session daneben öffnen“ | **Daneben**, Cmd+Shift+D | Esc, Klick daneben, Kachel herausziehen |
| Suche mit „Dateien“ | Lupe im Explorer, Cmd+P, **Datei wählen** in einem leeren Feld | Esc, Klick daneben, Treffer öffnen |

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
   Mit Pfeil hoch/runter, Pos1 und Ende gehst du durch die Karten; Entf (unter macOS ⌫) entfernt die fokussierte Karte aus der Liste, mit „Rückgängig“.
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

- **Fenster schließen** (**Datei → Fenster schließen**, das ✕ des Fensters; Cmd+W nur auf der Startseite und am letzten Tab, sonst schließt es den Tab, siehe „Tastenkürzel“): ohne Rückfrage, außer eine Datei hat ungespeicherte Änderungen (Ablauf 18a). Sessions laufen im Hintergrund weiter. Unter macOS bleibt die App im Dock; ein Klick aufs Dock zeigt wieder die Startseite. Unter Windows beendet das letzte Fenster die App.
- **Minimap beenden** (Cmd+Q): Hat in einem Fenster eine Datei ungespeicherte Änderungen, fragt die App zuerst danach (Ablauf 18a); „Abbrechen“ lässt die App offen. Haben offene Umgebungen Sessions mit Status *läuft*, fragt die App „Minimap beenden? N Sessions arbeiten noch.“
  - **Im Hintergrund weiterlaufen lassen** (Standard): Die App endet, die Sessions laufen weiter.
  - **N laufende beenden**: Die App beendet genau diese Sessions und dann sich selbst. Solange steht „N Sessions werden beendet …“ im Fenstertitel. Scheitert eine, nennt die App sie, sagt „Minimap bleibt offen.“ und bleibt offen.
  - **Abbrechen** oder Esc: Die App bleibt offen.

Ohne Session mit Status *läuft* endet die App ohne Rückfrage. Sessions mit anderem Status laufen im Hintergrund weiter.

## 5. Raster

1. Oben steht je Status eine Zahl: *braucht dich*, *frei*, *läuft*. Ein Klick auf eine Zahl zeigt nur diese Sessions, ein zweiter wieder alle; mit Filter stehen dahinter **Alle zeigen** und Esc, der Fokus geht an die Zahl zurück. Die Zahlen sind derselbe Statusfilter wie im Menü **Filtern** der Seitenleiste (app-rahmen/74): Ein Klick setzt dort genau diesen Status, auch wenn im Menü mehrere gewählt sind, und das Häkchen folgt; ein Klick auf den allein gesetzten hebt ihn auf. Im Menü gewählte Status stehen hier gedrückt. Die Listen **Beendet** und **Archiv** filtern nur nach Anbieter, Art und Konto, nicht nach dem Status. Rechts davon **Beendet (n)** und **Archiv (n)**. Ist Anbieter, Art oder Konto gesetzt, zählen die Zahlen und **Beendet (n)** nur passende Sessions (Ribbon, Titelzeile und **Archiv (n)** zählen alle), und unter den Zahlen steht „Filter aktiv: …“ mit denselben Werten wie der Chip der Seitenleiste und einem Kreuz, das alle Filter löscht (der Fokus geht an die Überschrift); dahinter **Gruppieren** (Standard, Anbieter, Art, Status). Hat Claude Code mehr als ein Konto, nennen Kachel, Chat und Leseansicht den Kontonamen, und der Filter Konto zeigt ihn statt „Konto N“ (mehrere-konten/14). Passt keine Kachel, steht „Keine Sessions mit diesem Status.“ (nur Status gesetzt) oder „Keine Session passt zu den Filtern.“ mit **Filter löschen**.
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
5. Die Kopfzeile der Session zeigt in einer Zeile Titel, Status als Wort und die verfügbaren Aktionen. Unter dem Terminal steht die Fußzeile mit Anbieter, Worktree mit Zustand, Modell, Herkunft, Subagents und dem verknüpften Ticket, getrennt durch „│“; eine fehlende Angabe fehlt ganz. Das Terminal dazwischen behält seine eigene Darstellung.
6. Scheitert das Anhängen vor dem ersten Bild, steht die Meldung am Schritt, mit **Erneut versuchen**. Später steht sie im Terminal: „Öffnen nicht möglich: …“ oder „„claude attach“ wurde beendet (Code n).“
7. Bricht die Verbindung ab (unter Windows, wenn der PTY-Helfer endet), steht im Terminal „Die Terminalverbindung ist abgebrochen.“ Die App verbindet jedes Terminal einmal von selbst neu und sagt einmal je Fenster: „Die Verbindung zu den Terminals war kurz weg. Minimap verbindet sie neu, die Sessions liefen weiter.“ Klappt das nicht, bietet das Vollbild **Neu verbinden**.

## 7. Leseansicht

1. Zeigt den Verlauf der Session als Markdown, mit Syntaxfarben und Zeilennummern in Code-Blöcken. Werkzeuge und Subagents stehen als eigene, kurze Zeilen dazwischen.
2. Neue Nachrichten erscheinen live. Wer weiter oben liest, behält seine Stelle.
3. Unter dem Verlauf, wo sonst das Eingabefeld steht, stehen „Nur lesen“ und der Ort, etwa „Im Terminal“, „In VS Code“ oder „Beendet“. Daneben steht **In neuem Chat fortsetzen**, je nach Session dazu **Übernehmen** oder **Fortsetzen**, in der Kopfzeile keines davon.
4. Läuft die Session in der Claude-Desktop-App oder in VS Code, gibt es kein **Übernehmen**.

## 8. Neue Session starten

Im nativen Chat führen [Direktnachrichten, Subsessions und Councils](session-kommunikation.md) zu weiteren Sessions.

**Schnellstart**
1. Klick auf **Neue Session** oder Cmd+N. Der Schnellstart nimmt die Wahl, die du zuletzt im Dialog getroffen hast, bei mehreren Konten immer das Standardkonto des Ordners.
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
   - **Konto**: nur bei mehreren Konten von Claude Code, vorbelegt mit dem Standardkonto des Ordners, sonst dem für alle Ordner. Darunter stehen die Kontingentfenster des gewählten Kontos. Ist es abgemeldet, heißt der Knopf **Anmelden …**: Die Anmeldung läuft im Dialog, danach startet die Session mit allen Eingaben. Ein Konto am Limit, ein doppeltes oder nicht erreichbares steht mit seinem Zustand da und ist nicht wählbar; ist es das Standardkonto, bleibt es gewählt und **Starten** ist gesperrt. Die Wahl gilt nur für diesen Start.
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
2. **Übernehmen** unter dem Verlauf legt `/bg` in die Zwischenablage und meldet an derselben Stelle „/bg Kopiert. Füge es im Terminal ein.“ Dort holt auch ← bei leerer Eingabe die Session in den Hintergrund.
3. Sobald die Session im Hintergrund läuft, wechselt die Leseansicht von selbst ins Vollbild-Terminal der App.

## 10. Session fortsetzen

Nur für eine beendete Session (Ort *nirgends*).

1. **Fortsetzen** in der Leseansicht, in der Liste **Beendet** oder im Rechtsklick-Menü.
2. Der Knopf zeigt „Wird fortgesetzt …“. Danach öffnet sich das Vollbild-Terminal, wenn du die Session gerade ansiehst.
3. Scheitert es, steht dort „Fortsetzen nicht möglich: …“, etwa weil der Arbeitsordner fehlt oder die Session inzwischen in einem Terminal läuft.

## 10a. In neuem Chat fortsetzen

Für jede Session, die sich in der Leseansicht nur lesen lässt, laufend oder beendet. Es entsteht eine neue native Session beim selben Anbieter; an die Vorlage geht nichts.

1. **In neuem Chat fortsetzen** unter dem Verlauf öffnet den gleichnamigen Dialog.
2. Unter **Aus dem Verlauf mitgeben** stehen **Letzte Nachricht**, **Letzte Antwort** und **Geänderte Dateien**; die ersten beiden sind gewählt. Was der Verlauf nicht hergibt, ist gesperrt.
3. **Auftrag** schreiben. Als Arbeitsordner ist **Neuer Worktree** vorgewählt, bei einer beendeten Vorlage **Hauptordner**. Dazu Modell und Berechtigungen.
4. **Session starten** öffnet den neuen Chat neben der Leseansicht. Scheitert es, bleibt der Dialog mit allen Eingaben stehen und nennt den Grund.

Auf dem Handy steht derselbe Knopf neben **Nur lesen**, siehe [Remote Control](remote-control.md#fremde-session-in-neuem-chat-fortsetzen).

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

Die Kachel zeigt die Subagents einer Session mit Name und Subagent-Status (*läuft*, *fertig*, *unbekannt*), live; ohne Subagents fehlt die Liste. Im Vollbild nennt die Fußzeile unter dem Terminal ihre Zahl („2 Subagents“), Namen und Status stehen im Tooltip. Ohne Subagents fehlt die Angabe dort ganz.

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

1. Links neben der Seitenleiste steht das **Ribbon**, die Hauptnavigation mit den Bereichen **Workspace**, **Feature Backlog**, **Inbox**, **Workflows**, **Dateien**, **Worktrees** und **Studio**, unten **Einstellungen** und **Leiste ausklappen**. Eingeklappt ist es 44 px breit und zeigt nur Symbole (Name und Kürzel im Tooltip), ausgeklappt Symbol und Beschriftung; das gilt für alle Ordner und bleibt über einen Neustart. Ein Klick auf einen anderen Bereich zeigt seinen Inhalt in der Seitenleiste, klappt sie aus und zeigt, wo es eine gibt, seine Übersicht im Hauptbereich (Dateien und Worktrees haben keine). Ein Klick auf den gewählten Bereich klappt die Seitenleiste ein und wieder aus. Im schmalen Fenster (bis 760 px) steht das Ribbon immer eingeklappt und ohne **Leiste ausklappen**, die gemerkte Einstellung bleibt; ein Bereich öffnet die Seitenleiste als Schublade rechts vom Ribbon über dem Hauptbereich (und seine Übersicht darunter), der gewählte schließt sie oder öffnet sie wieder, der Fokus bleibt dabei im Ribbon. Der Hauptbereich ist dann `inert`, das Ribbon nicht. Escape oder ein Klick daneben schließt die Schublade, der Fokus geht an den gewählten Bereich im Ribbon; über den Knopf der Titelzeile geöffnet an diesen Knopf. Dateien zeigt den Explorer, Worktrees und Studio ihre Listen. **Workspace** (app-rahmen/70, seit dem Zusammenlegen mit dem früheren Bereich Sessions) zeigt oben seine Workspaces (app-rahmen/93): die unbenannten Workspace-Tabs („Workspace 2“), eine ungespeicherte Ansicht (leise „ungespeichert“) und die gespeicherten Ansichten, ohne die Anordnungsvorlagen; wer als Tab offen ist, trägt leise „offen“, der Workspace des vorderen Workspace-Tabs die Zahl seiner Felder und die Markierung. Klick oder Enter bringt seinen Tab nach vorn oder öffnet ihn als neuen Tab (Abschnitt 20a); eine gespeicherte Ansicht hat mit Rechtsklick, Kontextmenütaste oder Umschalt+F10 ein Menü mit **Umbenennen …**, **Duplizieren …** und **Löschen …**. Unter dem Workspace des vorderen Workspace-Tabs stehen eingerückt die Felder seiner Anordnung, auch wenn gerade ein Tab mit einer Seite vorn steht: Symbol, Titel der Session oder Name der Datei, bei Sessions das Statuswort in seiner Farbe (beendet ohne Farbe); Klick oder Enter bringt den Tab nach vorn und macht das Feld aktiv. Darunter, durch eine Linie getrennt, steht der Abschnitt **Sessions** mit dem Session-Baum, wie früher der eigene Bereich: Kopfzeile mit Plus, **Filtern** und **Alle zuklappen**, der Name führt zu „Alle Sessions“. Die Workspaces nehmen höchstens zwei Fünftel der Höhe, beide Teile rollen für sich. **Feature Backlog** listet die sichtbaren Features (dieselben, die das Ribbon zählt) mit „n läuft“ in Blau, wenn eine Session darin läuft, sonst der Zahl der Tickets, nie „braucht dich“; Klick oder Enter öffnet das Board, das offene Feature ist markiert. **Inbox** (app-rahmen/71) zeigt zuerst den Abschnitt „Braucht dich“ (Überschrift als Wort in Amber) mit genau den Einträgen, die das Ribbon zählt, dann „Weitere Unterhaltungen“ (offene, ohne archivierte); je Zeile Absender und Betreff, rechts die Zeit. Klick oder Enter öffnet die Seite Inbox an diesem Eintrag bzw. mit dieser Unterhaltung, der offene ist markiert; beantwortet rückt ein Eintrag unter die übrigen. **Workflows** listet je Workflow eine Zeile mit Symbol und Name (archivierte nur mit laufendem Lauf), darunter eingerückt seine laufenden Läufe mit ihrem Zustandswort, „Läuft“ in Blau; ein Workflow öffnet die Seite Workflows mit ihm, ein Lauf den Lauf, der offene ist markiert. Alle diese Listen sind ein Tabstopp (↑ ↓, Pos1/Ende, Enter), auch über beide Abschnitte der Inbox; leer steht „Keine Felder“, „Keine Features“, „Alles erledigt“ bzw. „Noch keine Workflows in diesem Projekt.“ **Kopfzeile** (app-rahmen/66): Jeder Bereich beginnt mit seinem Namen und rechts seinen Aktionen, bündig 16 px vom Rand wie der Inhalt darunter: Workspace neben dem Namen den aktiven Workspace als Text mit Chevron (früher in der Statusleiste), der den Umschalter mit allen Workspaces öffnet, und ein Plus **Neuer Workspace …**, das gleich nach einem Namen fragt und die aktuelle Anordnung als neuen Workspace speichert, der danach aktiv ist (ohne Anordnung ist es aus; Vorlagen gibt es im Umschalter); der Abschnitt Sessions ein Plus für **Neue Session mit Optionen …**, **Filtern** und **Alle zuklappen**, Feature Backlog ein Plus für **Neues Feature …**, Workflows ein Plus für **Neuer Workflow**, Dateien **Alle zuklappen**, Studio ein Plus mit dem Menü **Prototyp hinzufügen**; Inbox und Worktrees haben keine Aktion. **Filtern** (app-rahmen/72) ist ein Trichter-Knopf mit Menü (Enter, Leertaste oder ↓ öffnen): „Status“ mit vier Häkchen (braucht dich, läuft, frei, beendet; keins gewählt heißt alle), dann „Anbieter“, „Art“ und „Konto“ mit je einer Wahl, „Alle“ zuerst, je Eintrag die Zahl der Sessions, die zu den übrigen gesetzten Gruppen passen. Eine dieser drei Gruppen steht nur, wenn mindestens zwei ihrer Werte vorkommen; ein gesetzter Wert einer Gruppe, die wegfällt, fällt mit. ↑ ↓ laufen über alle Gruppen, Leertaste oder Enter haken an und lassen das Menü offen, Escape und Tab schließen und geben den Fokus an den Knopf, ein Klick daneben schließt; ein langes Menü rollt. Mit gesetztem Filter steht **Filter löschen** am Ende, der Knopf in Akzentfarbe heißt „Filtern, Filter aktiv“, und unter der Kopfzeile steht der Chip „Filter aktiv: …“ mit den Werten (so viele, wie hineinpassen, sonst „+n“; ein Konto ohne Nummer als „Konto unbekannt“), der das Menü öffnet, und einem Kreuz, das alle Filter löscht. Der Baum zeigt nur passende Sessions; mit „beendet“ stehen die beendeten gleich da, ohne Zeile „n beendet“. Passt nichts, steht „Keine Sessions mit diesem Status.“ (nur Status gesetzt) oder „Keine Session passt zu den Filtern.“ mit **Filter löschen**. Die Wahl gilt für das Fenster, auf der Seite Sessions (Kacheln, Zahlen und „Beendet (n)“, Abschnitt 5) und für die Auswahlfelder „Filtern“ der Liste und der Session-Auswahl; die Listen Beendet und Archiv und die Session-Auswahl filtern nur nach Anbieter, Art und Konto, der Status gilt dort nicht. Am Ende des Menüs steht immer „Anzeige“ (app-rahmen/73) mit **Gruppiert** (Feature › Ticket › Session) und **Ohne Gruppierung**, ohne Zahl; die Wahl ist kein Filter (kein Chip, keine Akzentfarbe) und bleibt je Ordner über einen Neustart. Ohne Gruppierung zeigt der Baum alle passenden Sessions als eine Liste ohne Feature- und Ticketzeilen, auch gestartete: braucht dich vor läuft vor frei, darin die jüngste Aktivität zuerst, die beendeten als „n beendet“ am Ende, danach „Terminals“. Die Sessions stehen ohne Pfeilspalte auf der Linie bei 16 px, hinter dem Titel leise „Feature › Ticketnummer“ (nur das Feature bei einer Session am Feature), nur wenn es ganz in die Zeile passt; der Name für Vorleser nennt es immer. Öffnen, Kontextmenü, `/` und Cmd+Shift+A wirken wie gruppiert. Beim Abschnitt Sessions, bei Feature Backlog, Inbox, Workflows und Studio ist der Name ein leiser Knopf zur Übersicht; solange sie im Hauptbereich steht, ist er als aktuell markiert. Ist eine Session, ein Feature (Board oder Epic) oder ein Workflow (Lauf, gewählter oder neuer Workflow) offen, steht vor dem Namen ein Pfeil zurück („← Sessions“, Tooltip „Zurück zu Sessions“). Board, Epic, gewählter Workflow und Lauf haben keinen eigenen Link zurück mehr; die Bibliothek der Workflows behält ihren Link ins Raster, ein Lauf im Feld **Schließen**. Bei eingeklappter Seitenleiste bleiben Zurück der Titelzeile (Alt+←, ein Schritt im Verlauf), das Ribbon und **Gehe zu**. In der Schublade schließt der Name die Schublade, und der Fokus geht in den Hauptbereich. **Einstellungen** öffnet die Seite „Einstellungen“ (Abschnitt 21a) und trägt solange die Markierung; der gewählte Bereich bleibt gewählt und gemerkt, die Seitenleiste zeigt solange die Gliederung der Seite. Ein Klick auf einen Bereich, auch den gewählten, verlässt die Seite und zeigt ihn, ohne die Seitenleiste einzuklappen. Den Bereich merkt sich die Seitenleiste je Ordner, auch über einen Neustart, ohne gemerkten Workspace. Öffnet der Hauptbereich die Übersicht eines anderen Bereichs (Gehe zu, Suche, Zurück), folgt der gewählte, außer Dateien oder Worktrees sind gewählt. **Zähler** (app-rahmen/69): Eingeklappt tragen nur Workspace (für die Sessions) und Inbox eine amberfarbene Zahl auf der oberen rechten Ecke ihres Symbols, die Zahl dessen, was dich braucht (ab 10 „9+“); die Titelzeile zeigt die Summe genau dieser Zahlen als Wort („3 brauchen dich“), und der Name jedes Knopfs nennt sein Wort für Vorleser („Workspace, 2 brauchen dich“). Ausgeklappt steht unter jedem Namen sein Zähler: Workspace „n braucht dich“ in Amber, sonst „n läuft“ in Blau, sonst die Zahl der Felder; Feature Backlog „n Features“; Inbox „n braucht dich“ in Amber, sonst „n neu“; Workflows „n läuft“ in Blau; Worktrees ihre Zahl, Studio „n offen“ oder die Zahl der Prototypen. 0 zeigt nichts. Filter der Seitenleiste wirken nicht auf diese Zähler. Tastatur: ein Tabstopp, ↑ ↓ und Pos1/Ende über alle Knöpfe, Enter oder Leertaste wählt. Cmd+Shift+E wählt Dateien, Cmd+Shift+S den Workspace, beide mit dem Fokus im Baum (bei Workspace im Session-Baum); Cmd+Shift+F das Feature Backlog mit seiner Seite. Unter **Gehe zu** stehen dazu **Workspace**, **Inbox**, **Workflows**, **Worktrees** und **Studio** ohne Kürzel und **Einstellungen** mit Cmd+, (Strg+,), auch über die Suche erreichbar: Sie wählen ihren Bereich; Workspace, Inbox und Workflows öffnen ihre Seite, Worktrees seine Liste mit dem Fokus darin, Studio Seite und Liste, Einstellungen die Seite Einstellungen mit dem Fokus im Filter.
   Die Bereiche lassen sich mit der Maus ziehen; ein Strich zeigt, wohin. Rechtsklick, Umschalt+F10 oder die Menütaste auf einem Bereich bieten **Ausblenden**, **Nach oben** und **Nach unten**, darunter je ausgeblendetem Bereich „… einblenden“ und nach einer Änderung **Zurücksetzen**; die letzten beiden gibt es auch neben den Bereichen. Ein- und ausblenden geht auch unter **Einstellungen › Allgemein**. Reihenfolge und Auswahl gelten für alle Ordner und bleiben über einen Neustart. Ein ausgeblendeter Bereich bleibt über **Gehe zu**, Suche und Kürzel erreichbar, das Ribbon markiert ihn dann nicht (app-rahmen/77).
2. Im Bereich **Sessions** stehen die Sessions des Ordners als Baum: Feature und Ticket als Überschriften (hat ein Feature nur ein Ticket, eine gemeinsame „Feature › Nummer Titel“), darunter die Sessions des Tickets; Sessions ohne Ticket unter **Ohne Ticket**. Eine Session, die eine andere mit `claude --bg` gestartet hat, trägt diese eingerückt unter sich. Archivierte Sessions fehlen; beendete der letzten sieben Tage ohne laufende Nachkommen stehen je Ebene in einer Zeile „n beendet“, die sich aufklappen lässt.
3. Jede Session-Zeile zeigt den Titel und rechts den Status-Punkt; das Status-Wort steht im Tooltip (nach 500 ms, auch bei Tastaturfokus) mit Zahl der Subagents und letzter Nachricht. Überschriften tragen einen amber Punkt, wenn darunter eine Session dich braucht.
4. Klick oder Enter auf eine Session öffnet sie im Vollbild, aus jeder Ansicht; die offene ist markiert. Im schmalen Fenster schließt sich danach die Schublade. Klick auf den Pfeil klappt, Klick auf einen Ticket-Titel öffnet das Ticket im Board. Lässt sich eine Session nicht öffnen, nennt die Zeile den Grund mit **Erneut versuchen**.
5. Tastatur im Baum: ↑ ↓, ← → (zuklappen, zur Überschrift, aufklappen), Pos1/Ende, `*` klappt die Geschwister auf, Buchstaben springen, `/` öffnet die Suche mit dem Reiter **Sessions**.
6. Ein Suchfeld hat der Baum nicht, auch der Bereich **Worktrees** nicht. Sessions findet die Suche der App: Cmd+F öffnet sie überall im Umgebungsfenster mit dem Reiter **Sessions**, außer auf Board, Feature Backlog und Inbox; dort springt Cmd+F in den Filter der Seite. Esc schließt die Suche, der Fokus kehrt zurück.
7. Rechtsklick, Umschalt+F10 oder die Menütaste öffnen das Kontextmenü. Session: **Öffnen**, **Daneben öffnen**, **Umbenennen …**, **Archivieren**, **Ticket öffnen** (nur mit Ticket), **Beenden …** (fragt wie an der Kachel) bzw. **Fortsetzen**. Ticket: **Ticket öffnen**, **Neue Session zum Ticket …**, **Aufklappen**/**Zuklappen**. Feature und **Ohne Ticket**: **Aufklappen**/**Zuklappen**. Pfeiltasten, Pos1/Ende und Buchstaben gehen durchs Menü; Esc und Tab schließen es.
8. Am rechten Rand der Seitenleiste ändert ein Griff die Breite: ziehen, ← → (mit Umschalt größer), Pos1/Ende für Minimum und Maximum, Enter oder Doppelklick für den Standard (252 px). Die Breite gilt für alle Bereiche, alle Ordner und Fenster und bleibt über einen Neustart. Im schmalen Fenster gibt es keinen Griff; die Schublade nimmt die gemerkte Breite.

## 17. Datei suchen

1. Cmd+P, **Datei suchen …** im Menü **Datei** oder `/` im Explorer öffnet die Suche der App mit dem Reiter **Dateien**: über alle Dateinamen der Umgebung, auch in `.git` und `node_modules`. Die Dateien liest sie bei jedem Öffnen neu. Über einem Dialog öffnet sie sich nicht. Unter **Alle** stehen höchstens fünf Dateien, **Alle Dateien** wechselt in den Reiter.
2. Die Suche findet Buchstaben in ihrer Reihenfolge, auch verteilt. Teile mit Leerzeichen dürfen in beliebiger Reihenfolge passen. Treffer im Dateinamen und an Wortanfängen stehen weiter oben. Treffer aus `.git` und `node_modules` stehen hinter allen anderen.
3. Jeder Treffer zeigt den Dateinamen, rechts seinen Ordner. Pfeiltasten wählen, Enter oder Klick öffnet. Die Datei erscheint in der Vorschau, und der Baum klappt bis zu ihr auf und scrollt hin. Cmd+Enter (Cmd-Klick) öffnet sie daneben in einem neuen Feld. Enter, bevor Treffer da sind, öffnet den ersten, sobald er kommt.
4. **Datei wählen** in einem leeren Feld öffnet dieselbe Suche; die gewählte Datei kommt in dieses Feld.
5. Esc schließt nur die Suche.
6. Canvas und Ticket-Referenzen wählen Dateien weiter in einer eigenen Auswahl mit derselben Rangfolge.

## 17a. Suche der App

1. Die Lupe in der Titelzeile (vor dem Knopf der rechten Seitenleiste) oder Cmd+K öffnet die Suche mit dem Reiter **Alle**, auch aus dem Terminal und auf der Startseite. Solange sie offen ist, ist die Lupe hervorgehoben.
2. Ohne Eingabe stehen oben die Schnellaktionen, darunter je Kategorie die fünf zuletzt verwendeten Elemente des Ordners. Auf der Startseite gibt es nur **Alle** und **Aktionen**; unter **Alle** steht als Schnellaktion nur **Ordner öffnen …**, darunter die zuletzt geöffneten Ordner.
3. Mit Eingabe stehen unter **Alle** die Gruppen Sessions, Tickets, Dateien, Aktionen, Chats, Worktrees und Terminals, je höchstens fünf Treffer; eine gekürzte Gruppe endet mit **Alle …**, das in ihren Reiter wechselt. Archivierte und geschlossene Elemente stehen hinten und tragen ihr Wort.
4. Reiter: **Sessions**, **Aktionen**, **Tickets**, **Dateien**, **Chats**, **Text**. Ctrl+Tab, Ctrl+Shift+Tab und ein Klick wechseln sie und behalten die Eingabe; Cmd+P und Cmd+F bei offener Suche beginnen in **Dateien** bzw. **Sessions** neu, mit leerer Eingabe. `>` vor der Eingabe wechselt zu **Aktionen**, `#` zu **Tickets** (`#42` findet Ticket 42).
5. **Text** durchsucht ab zwei Zeichen die Inhalte der Dateien (ripgrep, auch `.scratch/`) und die Nachrichten der Inbox-Chats, gruppiert je Datei, Ticket oder Chat, mit Zeilennummer. Darunter steht, wie viele Fundstellen es sind, während der Suche **Suche läuft …**, ohne ripgrep ein Fehler.
6. Enter oder Klick öffnet wie ein Klick auf das Element; eine Fundstelle öffnet die Vorschau an der Zeile, bei Tickets und Chats das Element. Cmd+Enter öffnet Sessions, Dateien und Terminals daneben. Esc schließt die Suche, der Fokus kehrt zurück.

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
8. Cmd+/ öffnet unter macOS auch im **Quelltext** einer Markdown-Datei die Übersicht **Tastenkürzel**; „Kommentar umschalten“ liegt dort darum nicht mehr auf Cmd+/. Unter Windows und Linux bleibt Ctrl+/ dort „Kommentar umschalten“, die Übersicht liegt auf F1.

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

## 20a. Tabs

Über dem Hauptbereich, unter der Titelzeile und rechts der Seitenleiste, steht immer eine Leiste mit Tabs, auch mit nur einem (app-rahmen/92, [ADR 0049](adr/0049-tabs-im-hauptbereich.md)). Ein Tab hält eine Ansicht des Hauptbereichs: einen Workspace mit seiner Anordnung von Feldern oder eine Seite, auch eine Session oder Datei allein. In einem Feld gibt es keine Tabs.

1. **Loser Tab:** Ribbon, Seitenleiste, **Gehe zu**, Suche, Kacheln und Explorer öffnen im losen Tab (Titel kursiv) und ersetzen seinen Inhalt; gibt es keinen, entsteht er rechts neben dem vorderen. Höchstens ein Tab ist lose. **Tab behalten** (Kontextmenü oder Doppelklick auf den Tab) macht ihn fest; Teilen oder **Daneben öffnen** im losen Tab macht ihn zum Workspace-Tab.
2. **In neuem Tab öffnen:** Cmd+Klick oder Mittelklick auf eine Kachel, eine Zeile im Session-Baum, im Explorer oder in einer Liste der Seitenleiste, oder **In neuem Tab öffnen** in ihrem Kontextmenü öffnet das Ziel in einem festen Tab.
3. **Ein Zuhause:** Eine Session, Shell oder Datei steht in höchstens einem Feld über alle Tabs, eine Seite (Board eines Features, Inbox, Einstellungen) in höchstens einem Tab. Öffnest du, was schon in einem Tab steht, kommt dieser nach vorn und sein Feld wird aktiv. Sessions in Tabs dahinter laufen weiter.
4. **Workspace-Tabs:** „+“ rechts in der Leiste (Cmd+T) öffnet einen neuen, unbenannten Workspace-Tab („Workspace 2“). Ein gespeicherter Workspace aus Umschalter (Cmd+Shift+L) oder Seitenleiste öffnet als Tab oder bringt seinen Tab nach vorn; dort und in der Seitenleiste trägt er dann „offen“. Steht sein Inhalt schon in einem anderen Tab, öffnet er wie gespeichert und der Inhalt zieht um; die Felder im anderen Tab bleiben leer stehen. **Als Workspace speichern …** im Kontextmenü eines unbenannten Tabs nimmt ihn in die Bibliothek, **Umbenennen …** benennt einen gespeicherten um. Nichts ersetzt den Inhalt eines Workspace-Tabs.
5. **Wechseln:** Klick, Enter oder Leertaste auf einen Tab; Ctrl+Tab und Ctrl+Shift+Tab, Cmd+1 bis Cmd+9 (siehe „Tastenkürzel“). Die Leiste ist ein Tabstopp: ← →, Pos1 und Ende wandern, Entf schließt, Umschalt+F10 öffnet das Kontextmenü. Ein Wechsel fragt nie; Ungespeichertes in Datei oder Canvas bleibt erhalten. Zurück und Vor gelten je Tab.
6. **„braucht dich“:** Braucht dich etwas in einem Tab, trägt er einen Punkt in Amber und das Wort („braucht dich“, „2 brauchen dich“); läuft und frei zeigen nichts. Ein schmaler Tab (unter 200 px) zeigt Punkt und Zahl, das Wort steht im Tooltip und im Namen für Vorleser. Beginnt ein Tab im Hintergrund dich zu brauchen, sagt die App das einmal leise an.
7. **Viele Tabs:** Die Tabs werden bis etwa 120 px schmaler, dann rollt die Reihe waagerecht. **Alle Tabs** rechts öffnet eine Liste mit Suche (**Tabs suchen**); ↑ ↓ wählen, Enter bringt den Tab nach vorn, Esc schließt.
8. **Umordnen:** Einen Tab an eine andere Stelle ziehen, oder Cmd+Shift+PageUp und Cmd+Shift+PageDown für den vorderen Tab; die neue Stelle wird angesagt („Verschoben: Tab 2 von 5“).
9. **In Tab verschieben …** im ⋯-Menü eines Felds (oder die Kopfzeile auf einen Tab ziehen) nimmt das Feld aus seiner Anordnung und gibt es einem anderen Workspace-Tab oder einem neuen rechts neben dem vorderen; sein Platz geht an den Nachbarn (app-rahmen/100).
10. **Schließen:** ✕ (am aktiven Tab und beim Darüberfahren), Mittelklick, **Tab schließen** oder **Andere Tabs schließen** im Kontextmenü, Cmd+W. Gefragt wird nur, wenn eine Datei mit Ungespeichertem damit wirklich ihr Feld verlässt, einmal für alle. Der Platz geht an den Tab rechts, sonst links. Ein gespeicherter Workspace bleibt in der Bibliothek, ein unbenannter verwirft seine Anordnung; Sessions laufen weiter. Die Leiste ist nie leer: ✕ am letzten Tab zeigt das Raster im losen Tab, Cmd+W am letzten Tab schließt das Fenster.
11. **Gemerkt je Ordner:** Jedes Fenster hat eigene Tabs. Beim nächsten Öffnen des Ordners kommen alle Tabs des Fensters wieder, das zuletzt schloss, mit Reihenfolge, vorderem Tab, Inhalt und Anordnung (app-rahmen/95). Nichts startet dabei; beendete Sessions stehen als Leseansicht, was es nicht mehr gibt, fällt weg, ein leerer Tab mit.

## 21. Sprache

1. **Ansicht › Sprache** (macOS: **Darstellung › Sprache**) bietet „Wie das System“, „Deutsch“ und „English“.
2. Die Wahl gilt sofort, ohne Neustart: Menü, offene Fenster, neue Fenster. Meldungen, die schon dastehen, bleiben in der alten Sprache.
3. Die App merkt sich die Wahl über einen Neustart. „Wie das System“ folgt der Sprache von macOS oder Windows; ist sie nicht Deutsch, gilt Englisch.
4. Dieselbe Wahl steht auf der Seite **Einstellungen** unter **Allgemein** (Abschnitt 21a); beide Stellen zeigen dieselbe Wahl.

## 21a. Seite Einstellungen

1. **Einstellungen** unten im Ribbon oder **Gehe zu › Einstellungen** (Cmd+, bzw. Strg+,, auch über die Suche und aus dem Terminal) öffnet im Hauptbereich die Seite „Einstellungen“ (app-rahmen/84). Über das Ribbon bekommt der Titel des Abschnitts den Fokus, über das Kürzel der Filter. Zurück und Vor kennen sie als eine Seite; ein Wechsel des Abschnitts ist kein eigener Schritt. Die Seite merkt sich den Abschnitt, solange das Fenster lebt; zuerst steht „Allgemein“.
2. Die Seite zeigt genau einen Abschnitt, ohne erklärende Sätze. Der Titel nennt ihn, bei einem Unterpunkt als „Gruppe / Abschnitt“ (etwa „Anbieter / Verbindungen und Diagnose“); gilt der Abschnitt nur für den geöffneten Ordner, steht rechts im Kopf „Dieser Ordner · <Name>“. Die Gruppen in ihrer Reihenfolge:
   - **Allgemein** (für alle Ordner, jede Änderung gilt sofort; app-rahmen/85): **Sprache** (Wie das System, Deutsch, English; gilt wie die Wahl im Menü sofort für Menü und alle Fenster), **Fenster schließen** (In den Tray, App beenden; ohne Symbol im Statusbereich steht „Kein Tray“, „In den Tray“ ist gesperrt und wird wählbar, sobald der Tray kommt), **Automatisch speichern** (dasselbe Häkchen wie im Menü Datei; beide folgen einander), darunter **Ribbon** mit je Bereich in der Reihenfolge des Ribbons **nach oben**, **nach unten** (wie das Ziehen im Ribbon) und einem Häkchen; ein ausgeblendeter Bereich sagt „Ausgeblendet“, behält seinen Platz und hat gesperrte Pfeile (Abschnitt 16a). Zuletzt, solange die Inbox läuft, **Austausch und globale Vorlagen** der Inbox mit „Alle Ordner“.
   - **Dokumente** (app-rahmen/85): **Lesedarstellung** („Alle Ordner“) mit denselben Feldern wie der Dialog hinter **Aa**, jede Wahl gilt sofort; **Lesedarstellung zurücksetzen** setzt die Vorgaben, danach stehen einige Sekunden „Zurückgesetzt“ und **Rückgängig**, das den Stand davor herstellt. **Lokale Historie** („Alle Ordner“) mit derselben Aufbewahrung wie im Dialog „Lokale Historie“ (Beim Speichern automatisch sichern, Tage, Stände je Datei, MiB je Ordner), ohne „Übernehmen“: Der Haken gilt sofort, eine Zahl beim Verlassen des Feldes, wenn sie im Bereich liegt; sonst ist das Feld markiert, die Zeile nennt den Bereich („1 bis 500“), und nichts wird geschrieben. Seite und Dialog folgen einer Änderung an der anderen Stelle. **Freigaben externer Bilder** („Dieser Ordner“) listet für den geöffneten Ordner je Host, natürlich sortiert, „Erlaubt“ oder „Blockiert“ mit **Entfernen**; danach fragt ein Bild dieses Hosts wieder. Ohne Freigaben steht „Keine Freigaben“.
   - **Anbieter** mit den Unterpunkten **Vorgaben** und **Verbindungen und Diagnose** (app-rahmen/76, neu app-rahmen/86). **Vorgaben** zeigt in Zeilen zweimal **Standard-Anbieter**, mit „Alle Ordner“ und „Dieser Ordner“ (dort zuerst „Globale Vorgabe“), **Letzte Auswahl pro Ordner merken**, **Tastenkürzel** (je Schnellstart-Platz ein Ziel, „Neue Session“ oder „Anbieter“) und **Installationen** mit „Alle Ordner“ an der Unterüberschrift, je Installation ein Haken mit Zustandswort, zuletzt **Regeln** mit „Dieser Ordner“. Es gibt keinen Knopf **Speichern**: Eine Änderung gilt kurz danach, wer den Abschnitt verlässt, schreibt sie sofort; eine Änderung während des Schreibens wird danach geschrieben. Wer eine Installation abhakt, wird sofort direkt unter ihrer Zeile gefragt („<Name> abschalten? Laufende Sessions bleiben offen.“), der Fokus steht auf **Abbrechen**, die Zeile sagt bis dahin „Wartet“; **Abbrechen** oder Escape laden den gespeicherten Stand, Bestätigen schreibt. Dasselbe gilt, wenn der Hauptprozess die Bestätigung verlangt. Codex im Terminal hat keinen eigenen Schalter (mehrere-konten/15): Der Dialog „Neue Session“ bietet es unter Windows x64, macOS und Linux an, solange Codex als Installation an ist. Fehlt die CLI, nennt er das und sperrt den Start; ist sie abgemeldet, nennt er die Anmeldung unter **Konten** oder im Terminal und startet trotzdem. Hat ein anderes Fenster die Einstellungen inzwischen geändert, sagt das ein Satz mit **Neu laden**, das den Entwurf aus dem gespeicherten Stand neu anlegt. **Verbindungen und Diagnose** zeigt CLI-Status, Programmpfad, Anmeldung und Chat-Verbindungen und die lokale Diagnose, ohne erklärende Sätze; sie prüfen und melden ab, ohne die Vorgaben zu ändern. Das Zahnrad über dem Raster, **Anbieter** in der Liste des Schnellstarts, ein Schnellstart-Kürzel mit dem Ziel „Anbieter“ und das Zahnrad neben der Session-Art im Dialog „Neue Session“ (der sich dabei wie mit **Abbrechen** schließt) öffnen die Seite bei **Anbieter / Vorgaben**, der Titel bekommt den Fokus.
   - **Inbox** (nur, solange die Erweiterung Inbox läuft; dieser Ordner) mit **Nachrichten**, **Ausführung**, **Kommunikation** und **Verbindungen und Diagnose** (app-rahmen/87); jede Änderung gilt sofort. **Nachrichten**: **Dichte** (Standard, Kompakt), **Rückkehrübersicht**, Archivieren inaktiver Verläufe bei Rückkehr, **Desktop-Benachrichtigungen** mit ihren Ereignissen und unter **Hintergrundbetrieb** die Zeile **Weiter ausführen, wenn der Ordner geschlossen ist** (ohne Systemstatus „Nicht verfügbar“, Haken gesperrt). **Ausführung**: die Grenzen als Zahlenfelder; ein Wert gilt beim Verlassen des Feldes, ein ungültiger nennt seinen Bereich („1 bis 32“) und wird nicht geschrieben, eine freie Grenze leer heißt „Ohne Grenze“. **Kommunikation**: direkte Markdown-Nachrichten, Kontaktmatrix, Rollenfreigaben und **Zugriffe**. **Verbindungen und Diagnose**: der Verweis zur Gruppe **MCP-Server** und die Diagnose („Unbekannt“ gedämpft). Der Reiter **Einstellungen** der Inbox öffnet die Seite bei Inbox › Nachrichten, **Rollen prüfen** und **Kommunikation** im Verzeichnis der Agenten bei Inbox › Kommunikation. Pausieren, Notstopp, Projekt einrichten und Migration stehen nicht mehr in den Einstellungen, sondern in der Kopfzeile der Inbox (app-rahmen/88): **Pausieren** (pausiert steht neben dem Titel „Pausiert“, und der Knopf heißt **Fortsetzen**), **Notstopp …** mit Rückfrage und das Menü **Weitere Aktionen** mit **Projekt einrichten …** und **Migration prüfen …**; erst wenn die Inbox geladen ist. Ein Stopp, den der Notstopp nicht bestätigen konnte, steht als Zeile „Stopp nicht bestätigt · Agent · unklar“ unter der Kopfzeile. Die Pause je Agent steht im Profil eines Agenten im Agentenverzeichnis (**Pausieren**, **Fortsetzen**), nur bei Profilen, die Minimap startet.
   - **Entscheidungen** (nur, solange die Erweiterung Entscheidungen läuft; dieser Ordner; agent-driven-interactions/10): **Entscheidungen in diesem Ordner** mit „Wie für alle Ordner (ein|aus)“, „Ein“ und „Aus“ und dem Zustand als Wort (Aktiv, Inaktiv, Nicht unterstützt, Nicht gespeichert); die Wahl gilt ab dem nächsten Lauf. Die Vorgabe **Für alle Ordner ein** steht bei der Erweiterung unter **Erweiterungen**.
   - **Autopilot** (dieser Ordner, app-rahmen/89): Zeilen unter **Abholen** (Aus Spalte, nur Ready; Gleichzeitig 1 bis 4; Zeitgrenze je Lauf 30 bis 480 Minuten, ab Werk 120, nicht abschaltbar, gezählt wird nur Arbeitszeit, auch bei ausgeschaltetem Autopilot, solange ein Fenster des Ordners offen ist; Features „Alle“ oder „Ausgewählte“ mit Suche darunter), **Vorlagen** (Aufgabe, Bug) und **Session** (Anbieter, Modell mit „Standard“, Aufwand, Berechtigungsmodus, bei Gemini ohne). Kein **Übernehmen**: Eine Änderung gilt kurz nach der letzten Eingabe, beim Verlassen des Abschnitts sofort; der Schalter bleibt, wie er ist. Lässt eine Vorlage das Ticket in der Auslöserspalte, steht der Grund an ihrer Zeile („bleibt in Ready“), oben „Nicht gespeichert“, und nichts wird geschrieben. Scheitert das Schreiben, steht dort „Nicht gespeichert:“ mit dem Grund. Das Zahnrad im Kopf des Dialogs „Autopilot“ schließt ihn und öffnet diesen Abschnitt.
   - **Workflow** (dieser Ordner, app-rahmen/90) mit **Board** und **Vorlagen**. **Board**: oben der Ort der Konfiguration („Nur auf diesem Rechner“ mit **Im Repository speichern** oder „Liegt im Repository: .minimap/workflow.json“), dann **Pfad im Ordner** mit „Ordner gefunden“ oder dem Grund darunter, **Spalten und Reihenfolge** (Name, verschieben, entfernen, „Spalte hinzufügen“ bis zwölf), **Status-Zuordnung**, **Session-Start** und **Worktrees**. Kein **Speichern**: Eine gültige Änderung gilt kurz nach der letzten Eingabe, beim Verlassen des Abschnitts sofort; der Pfad gilt erst beim Verlassen des Feldes oder mit Enter. Hält ein ungültiger Wert die Änderung auf, steht oben „Nicht gespeichert“; scheitert das Schreiben, „Nicht gespeichert:“ mit dem Grund. Ändert sich die Konfiguration außerhalb, während der Abschnitt eine Änderung hält, steht „Die Konfiguration wurde außerhalb geändert.“ mit **Neu laden** und **Weiter bearbeiten**; bis zur Wahl schreibt er nichts. **Vorlagen**: die Liste der Vorlagen und die gewählte zum Bearbeiten; eine Änderung schreibt kurz danach in ihre Datei, eine eingebaute Vorgabe wird dabei zur eigenen Datei. Bei der ersten fragt der Abschnitt, ob die übrigen Vorgaben mit angelegt werden; wer ihn verlässt, solange die Frage offen ist, legt sie mit an. **Workflow konfigurieren** im Feature Backlog öffnet **Workflow › Board**.
   - **Erweiterungen** (die Liste der Erweiterungen mit ihren Schaltern) und **MCP-Server** (Endpunkt, Server, Im Projekt), je ohne Unterpunkte.
3. Solange die Seite steht, zeigt die Seitenleiste die Kopfzeile „Einstellungen“ (ohne Aktionen), darunter den Filter **Einstellungen filtern** und die Gliederung mit den Gruppen. Die Gruppe des gezeigten Abschnitts klappt ihre Unterpunkte auf; der gezeigte Eintrag ist markiert. Klick oder Enter auf eine Gruppe zeigt ihren ersten Abschnitt, auf einen Unterpunkt diesen; der Titel bekommt den Fokus. Jeder Eintrag ist ein eigener Tabstopp. Im schmalen Fenster steht die Gliederung in der Schublade.
4. Ist die Gliederung nicht zu sehen (Seitenleiste eingeklappt, schmales Fenster mit geschlossener Schublade, Fokusmodus), stehen Filter und ein Auswahlfeld mit „Gruppe › Abschnitt“ oben auf der Seite.
5. **Filter:** Eine Eingabe findet Einstellungen nach der Beschriftung ihrer Zeile, ihrem Abschnitt und ihrer Gruppe; statt der Gruppen stehen die Treffer da, je mit ihrem Abschnitt, ohne Treffer „Keine Einstellung“. Enter öffnet den ersten Treffer, ↓ geht in die Treffer, ↑ ↓ wandern durch sie und vom ersten zurück ins Feld; Esc leert erst den Filter. Ein Treffer zeigt seinen Abschnitt, rollt zu seiner Zeile, markiert sie kurz und gibt ihrem Feld den Fokus; fehlt die Zeile, bekommt der Titel den Fokus. Nach der Wahl ist der Filter leer.
6. Ein Klick auf einen Bereich im Ribbon verlässt die Seite (Abschnitt 16a). Breiten, gemerkte Bereiche, Darstellungsumschalter und andere Zustände stehen nicht auf der Seite; Dialog „Lesedarstellung“, „Lokale Historie“ und die Menüpunkte bleiben.

## 22. Tasten im Terminal unter Windows

Im Vollbild-Terminal gelten unter Windows die Tasten von Windows Terminal und VS Code:

- Strg+V fügt Text der Zwischenablage ein. Liegt dort nur ein Bild, liest Claude Code es selbst, wie mit Alt+V.
- Strg+C kopiert, wenn Text markiert ist. Sonst geht es an `claude` und bricht ab oder leert die Eingabe. Strg+Umschalt+C kopiert nur.
- Umschalt+Enter macht eine neue Zeile in der Eingabe, ohne abzuschicken.
- `claude` nutzt die Maus. Text markierst du mit Umschalt+Ziehen.
- Rechtsklick kopiert eine Markierung, ohne Markierung fügt er ein.
- Dateien und Ordner aus dem Datei-Explorer von Windows aufs Terminal ziehen fügt ihre Pfade ein (siehe 19).

Unter Linux gelten dieselben Tasten; ein Bild aus der Zwischenablage liest Claude Code dort mit Strg+V. AltGr-Zeichen und Akzent-Tasten fasst die App nicht an. Unter macOS gelten Cmd+C und Cmd+V.

Ctrl+Tab, Ctrl+Shift+Tab und Ctrl+PageUp/PageDown wechseln auch im Terminal den Tab; Ctrl+T, Ctrl+W und Ctrl+1 bis 9 gehen im Terminal an `claude` (app-rahmen/98).

F1 öffnet im Terminal einer Claude-Session die Übersicht **Tastenkürzel**. Im Terminal einer reinen Shell bleibt F1 bei der Shell (etwa die Hilfe der PowerShell); dort öffnen **Hilfe → Tastenkürzel** und `?` außerhalb des Terminals die Übersicht.

## Aktionen nach Ort

| Ort | Öffnet als | Übernehmen | Fortsetzen | Beenden | Umbenennen |
| --- | --- | --- | --- | --- | --- |
| *App* | Vollbild-Terminal (oder das andere Fenster) | – | – | ja, unter Windows mit Rückfrage, sonst bei *läuft* | nur bei *frei* |
| *Hintergrund* | Vollbild-Terminal | – | – | ja, Rückfrage bei *läuft* | nein: „Geht, sobald die App angehängt ist.“ |
| *Terminal* | Leseansicht | ja | – | nein: „Erst übernehmen, dann beenden“ | nein: „Im Terminal /rename tippen.“ |
| *Terminal*, in Desktop-App oder VS Code | Leseansicht | nein | – | nein, dort beenden | nein, dort umbenennen |
| *nirgends* (in **Beendet**) | Leseansicht | – | ja | – | ja |
| unbekannt | lässt sich nicht öffnen | – | – | – | nein |

## Tastenkürzel

Alle Kürzel zeigt die App selbst: **Hilfe → Tastenkürzel**, Cmd+/ (Windows und Linux: F1) oder `?` öffnen eine Übersicht nach Bereichen mit Filter, im Fenster der Startseite nur mit den Kürzeln, die dort gelten. Die Kürzel aus dem Menü stehen auch in den Tooltips der Knöpfe. Sie kommen aus dem Befehls-Register (`src/shared/app-menu-commands.ts`, `src/shared/commands.ts`).

| macOS | Windows | Menü | Wo | Wirkung |
| --- | --- | --- | --- | --- |
| Cmd+N | Ctrl+N | Datei | Umgebungsfenster | Neue Session per Schnellstart |
| Cmd+Shift+N | Ctrl+Shift+N | Datei | Umgebungsfenster, auch aus dem Terminal | Dialog „Neue Session“ |
| Ctrl+Shift+T | Ctrl+Shift+T | Datei | Umgebungsfenster, auch aus dem Terminal | Neues Terminal (auch unter macOS mit Ctrl) |
| Cmd+K | Ctrl+K | – | Jedes Fenster, auch aus dem Terminal | Suche mit dem Reiter **Alle** |
| Cmd+P | Ctrl+P | Datei | Umgebungsfenster | Suche mit dem Reiter **Dateien** |
| Cmd+F | Ctrl+F | – | Umgebungsfenster, auch aus dem Terminal | Suche mit dem Reiter **Sessions**; auf Board, Feature Backlog und Inbox der Filter der Seite |
| Cmd+O | Ctrl+Shift+O | Datei | Jedes Fenster, auch aus dem Terminal | Ordner öffnen (wie **Ordner wechseln**) |
| Cmd+S | Ctrl+S | Datei | Umgebungsfenster | Datei der aktiven Hälfte speichern |
| Cmd+Shift+R | Ctrl+Shift+R | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Zurück zum Raster (bis git/06 Cmd+Shift+G) |
| Cmd+Shift+G | Ctrl+Shift+G | Ansicht | Umgebungsfenster, auch aus dem Terminal | Git-Leiste öffnen und schließen (git/06, G6) |
| Cmd+Shift+F | Ctrl+Shift+F | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Feature Backlog |
| Cmd+[, Cmd+] | Alt+←, Alt+→ | – | Umgebungsfenster | Zurück und Vor im Verlauf des vorderen Tabs: Jeder Tab hat seinen eigenen, ein Wechsel des Tabs ist kein Schritt, Schließen verwirft ihn (app-rahmen/96) |
| Cmd+Shift+L | Ctrl+Shift+L | – | Umgebungsfenster | Workspace wechseln |
| Cmd+, | Ctrl+, | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Seite **Einstellungen**, Fokus in den Filter der Gliederung oder, ohne Gliederung, oben auf der Seite (app-rahmen/84) |
| Cmd+Shift+E | Ctrl+Shift+E | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Ribbon: Bereich **Dateien**, Fokus in den Baum; im schmalen Fenster öffnet die Schublade |
| Cmd+Shift+S | Ctrl+Shift+S | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Ribbon: Bereich **Workspace**, Fokus in seinen Session-Baum, die Seite im Hauptbereich bleibt; im schmalen Fenster öffnet die Schublade. Ersetzt „Session wechseln“ |
| Cmd+Shift+A | Ctrl+Shift+A | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Nächste Session, die dich braucht, reihum in der Folge des Rasters; ist der Bereich **Sessions** gewählt, klappt der Baum bis zu ihr auf |
| Cmd+Shift+D | Ctrl+Shift+D | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Daneben öffnen: Popup „Session daneben öffnen“ |
| Cmd+Shift+U | Ctrl+Shift+U | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Aktives Feld unten teilen (Cmd+Shift+D teilt rechts) |
| Cmd+Shift+M | Ctrl+Shift+M | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Aktives Feld vorübergehend vergrößern und zurück |
| Cmd+Shift+W | Ctrl+Shift+W | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Aktives Feld schließen, bei ungespeicherten Änderungen mit Rückfrage |
| Cmd+Alt+Pfeil | Ctrl+Alt+Pfeil | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Nachbarfeld in Pfeilrichtung aktiv machen; ein vergrößertes Feld stellt die Anordnung zuerst wieder her; die App sagt das neue Feld an („Feld 2 von 4: Titel, Status“) |
| Cmd+0, Cmd+Plus, Cmd+- | Ctrl+0, Ctrl+Plus, Ctrl+- | Ansicht | Jedes Fenster | Originalgröße, Vergrößern, Verkleinern |
| Cmd+/ | F1 | Hilfe | Jedes Fenster, auch aus dem Terminal; F1 nicht aus einer reinen Shell | Übersicht **Tastenkürzel** öffnen und wieder schließen; nicht über einem anderen Dialog, Popup oder Menü |
| `?` | `?` | – | Jedes Fenster, nicht beim Tippen in Textfeld, Editor oder Terminal | Übersicht **Tastenkürzel** öffnen; dort und in ihrem Filter bleibt `?` ein Zeichen, im Terminal für `claude` |
| Ctrl+Tab, Ctrl+Shift+Tab | dieselben | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Nächster und voriger Tab in der Folge der Leiste, im Kreis (app-rahmen/98); in der Suche ihre Reiter |
| Ctrl+PageDown, Ctrl+PageUp | dieselben | – | Umgebungsfenster, auch aus dem Terminal | Nächster und voriger Tab, wie Ctrl+Tab |
| Cmd+1 bis Cmd+8, Cmd+9 | Ctrl+1 bis Ctrl+8, Ctrl+9 | Gehe zu (nur Cmd+9) | Umgebungsfenster; unter Windows und Linux nicht aus dem Terminal | Tab 1 bis 8, mit 9 der letzte Tab |
| Cmd+T | Ctrl+T | Gehe zu | Umgebungsfenster; unter Windows und Linux nicht aus dem Terminal | Neuer Workspace-Tab, wie „+“ |
| Cmd+W | Ctrl+W | Gehe zu | Jedes Fenster; unter Windows und Linux nicht aus dem Terminal | Vorderen Tab schließen, mit denselben Rückfragen wie ✕; am letzten Tab und auf der Startseite das Fenster schließen |
| Cmd+Shift+PageUp, Cmd+Shift+PageDown | Ctrl+Shift+PageUp, Ctrl+Shift+PageDown | Gehe zu | Umgebungsfenster, auch aus dem Terminal | Vorderen Tab nach links oder rechts verschieben (app-rahmen/99) |
| Cmd+Q | – | Minimap | App | App beenden, bei laufenden Sessions mit Rückfrage |
| Alt-Klick auf **Neue Session** | Alt-Klick | – | Raster | Dialog „Neue Session“ |
| Enter, Leertaste | Enter, Leertaste | – | Kachel, Explorer | Öffnen, Ordner auf- oder zuklappen |
| Pfeiltasten, Pos1, Ende | dieselben | – | Raster, Fokus auf einer Kachel | Zur Kachel daneben, darüber oder darunter, zur ersten oder letzten |
| Pfeil hoch, Pfeil runter, Pos1, Ende, Enter, Leertaste | dieselben | – | Ribbon | Zum Knopf darüber oder darunter (reihum), zum ersten oder letzten, auch Einstellungen und Ausklappen; Enter oder Leertaste wählt den Bereich, beim gewählten klappt die Seitenleiste ein oder aus |
| Umschalt+F10, Kontextmenü-Taste | dieselben | – | Explorer | Menü des Eintrags |
| Umschalt+F10, Kontextmenü-Taste | dieselben | – | Ribbon | Bereich ausblenden, verschieben, ausgeblendete einblenden, zurücksetzen |
| `/` | `/` | – | Session-Baum | Suche mit dem Reiter **Sessions** |
| `/` | `/` | – | Board | Fokus in den Filter des Boards |
| N | N | – | Board | Neues Ticket |
| Alt+←, Alt+→ | Alt+←, Alt+→ | – | Board, Fokus auf einem Ticket | Ticket eine Spalte zurück oder weiter |
| ⌫ | Entf | – | Startseite, zuletzt geöffnet | Ordner aus der Liste entfernen, mit „Rückgängig“ |
| Pfeiltasten, Enter | dieselben | – | Suche, Dateiauswahl, Startordner im Dialog | Treffer wählen und öffnen |
| Cmd+Enter | Ctrl+Enter | – | Suche | Session, Datei oder Terminal daneben in einem neuen Feld öffnen |
| Ctrl+Tab, Ctrl+Shift+Tab | dieselben | – | Suche | Nächster und voriger Reiter |
| Esc | Esc | – | Suche, Dateiauswahl, Dialoge, Popup | Schließen |
| Esc | Esc | – | Leseansicht, Datei-Vorschau | Ein vergrößertes Feld wiederherstellen, sonst zurück ins Raster, ohne Rückfrage; die Anordnung bleibt. Esc schließt nie ein Feld |
| Esc | Esc | – | Rückfrage „Speichern, Verwerfen, Abbrechen“ | Abbrechen |

Im Fenster der Startseite sind **Neue Session**, **Datei suchen**, **Speichern** und alles unter **Gehe zu** außer **Tab schließen** aus; Cmd+W schließt dort das Fenster.

Im Vollbild-Terminal gehen die übrigen Tasten an `claude`, auch Esc, `?`, Ctrl+N, Ctrl+P, Ctrl+S, Ctrl+O, Ctrl+W, Ctrl+T und Ctrl+1 bis Ctrl+9 (Claude Code, Codex und Gemini belegen Ctrl+T, Codex und Gemini Ctrl+W). Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PageUp und Ctrl+PageDown (auch mit Shift) nimmt die App immer, auch unter macOS: Keine der CLIs belegt sie. F1 geht unter Windows und Linux nicht an `claude`, sondern öffnet die Übersicht (im Terminal einer reinen Shell bleibt F1 bei der Shell); Ctrl+/ bleibt bei `claude` (das Terminal schickt dafür Ctrl+_, in Claude Code „Rückgängig“). Unter Windows nimmt Ctrl+Shift mit einem Buchstaben aus der Tabelle `claude` nichts weg: Das Terminal schickt dafür dasselbe Zeichen wie für Ctrl mit dem Buchstaben, und das bleibt bei `claude`. Darum öffnet unter Windows Ctrl+Shift+O den Ordner, denn Ctrl+O zeigt in Claude Code das Transcript.
