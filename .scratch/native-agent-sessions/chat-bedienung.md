# Arbeiten im Agenten-Chat

Der Chat teilt sich den Workspace mit Terminal, Dateien und Vorschau. Die Blase rechts kennzeichnet die eigene Nachricht. Darunter stehen die tatsächlich mitgesendeten Bezüge. Die Anzeige eines Dateinamens ist kein eingefrorener Stand der Datei. Ein Klick auf eine Projektdatei öffnet ihre aktuelle Fassung in der Vorschau. Verweise außerhalb der Umgebung bleiben Text.

## Start und Auftrag

Im Dialog **Neue Session** den Anbieter **Codex** oder **Claude Code** und die Session-Art **Chat** wählen. Claude Code verwendet die Anmeldung der installierten CLI. Anmeldung und Kontowechsel bleiben bei Claude Code. Anschließend in Minimap **Erneut prüfen** wählen. Die normale Terminal-Session bleibt unabhängig davon verfügbar.

### Neue Arbeitskopie

Für eine unabhängige Aufgabe **Neuer Worktree** wählen. Basis, neuen Branch und Ordner prüfen. Nicht committete Änderungen bleiben im Hauptordner. **Worktree anlegen** reserviert den Ordner und verwendet die vorhandene Vorbereitung. Befehle und Herkunft vor der Freigabe prüfen. Bei einer offenen Rückfrage oder einem Fehler bleibt der erzeugte Ordner erhalten. Die Vorbereitung darin wiederholen oder bewusst ohne Vorbereitung weiterarbeiten. Erst **Starten** öffnet die Session im ausgewählten Ordner. Ist der Ordner nicht mehr verfügbar, einen gültigen Ordner wählen.

### Claude Code

- **Modell und Aufwand** – Die Vorgabe überlässt die Auswahl der CLI. Sonnet, Opus und Haiku sind explizite Modellnamen. Welche Modelle und Aufwandsstufen das Konto nutzen darf, entscheidet der Anbieter.
- **Nur lesen** – Claude kann im Arbeitsordner Dateien lesen und suchen. Text- und Bildanhänge lassen sich vor dem Versand prüfen. Claude kann im selben Auftrag Rückfragen stellen. Die Antwort gilt für die angezeigte Frage.
- **Mit Dateifreigabe** – Im Chat unter **Berechtigungen** wählen. Vor jeder Änderung zeigt Minimap Ziel und Vorschlag. Bei einer Ersetzung stehen die entfernten Zeilen mit Minus und die neuen mit Plus da. Bei einer vollständigen Datei zeigt die Karte den neuen Inhalt. **Einmal erlauben** gilt nur für diese Aktion. Eine Ablehnung oder Unterbrechung erteilt keine spätere Freigabe. Die Vorschau ist auf 262 144 Zeichen begrenzt. Größere Vorschläge müssen in kleinere Änderungen geteilt werden.
- **Erst fragen** – Unter **Mit Dateifreigabe** zusätzlich **Shell-Befehle einzeln anfragen lassen** wählen. Claude darf dann einen Bash-Befehl vorschlagen. Der vollständige Befehl und der Arbeitsordner stehen auf der Karte. Jeder Aufruf braucht eine eigene Entscheidung, auch bei identischem Befehl. Ein erlaubter Befehl läuft mit den eigenen Benutzerrechten und kann außerhalb des Arbeitsordners wirken. Befehle mit unklarer Wirkung ablehnen. Ein Ergebnis enthält nur dann einen Exit-Code, wenn ihn die CLI als Zahl bestätigt.
- **Arbeitsordner freigeben** – Für einen Auftrag ändert Claude Dateien im Arbeitsordner ohne Rückfrage (`--permission-mode acceptEdits`). Shell-Befehle bleiben gesperrt, die Dateiwerkzeuge bleiben auf den Arbeitsordner begrenzt.
- **Ohne Rückfragen** – Für einen Auftrag führt Claude Änderungen und Shell-Befehle ohne jede Rückfrage aus (`--permission-mode bypassPermissions` mit `--allow-dangerously-skip-permissions`). Die Dateiwerkzeuge bleiben auf den Arbeitsordner begrenzt; ein Befehl läuft mit den eigenen Benutzerrechten und kann außerhalb davon wirken. Die Karte warnt davor.
- **Erkennung** – Beide Profile erscheinen nur, wenn `claude --help` den Modus in der Auswahl von `--permission-mode` nennt (für **Ohne Rückfragen** zusätzlich `--allow-dangerously-skip-permissions`) und das Freigabeprotokoll bestätigt ist. Meldet die CLI beim Start einen anderen Modus als den gewählten, lehnt Minimap den Auftrag ab. Beide Profile gelten nur für den einen Auftrag: Danach steht die Wahl wieder auf **Nur lesen**, gespeicherte und wartende Entwürfe behalten sie nicht, und Teams können sie nicht wählen.
- **Grenzen** – Keine dauerhafte Schreibberechtigung über einen Auftrag hinaus, keine Hintergrundaufträge über die Shell-Option der CLI, keine automatische Ausführung von Skill-Skripten, Plugins oder MCP-Servern. Die Anmeldung sowie die Abrechnung einschließlich möglicher Zusatznutzung bleiben bei Claude Code. Beim Wechsel zu **Nur lesen** entfällt die Shell-Auswahl.

Die Modellauswahl im Startdialog gilt auch beim Einstieg ohne erste Nachricht. Der Kreis am Eingabefeld öffnet **Kontext** mit der zuletzt gemeldeten Auslastung, Arbeitsordner, Branch und Bezügen. Enter sendet, Umschalt+Enter beginnt eine neue Zeile. Vom fokussierten Verlauf aus führt die nächste Tabulatortaste zum Sprung in die Eingabe.

- **Design** – Ein Bild per Zwischenablage oder per Drag-and-drop hinzufügen. Die Miniatur öffnet die Vorschau. PNG, JPEG und WebP brauchen ein Modell, das Bildeingaben meldet.
- **Dokumente und Tabellen** – Externe Textdateien, CSV, DOCX oder XLSX in die Eingabe ziehen oder einfügen. Die Dateiauswahl im Menü **+** übernimmt nur den Pfad. Minimap liest bei DOCX den Dokumenttext und bei XLSX die gespeicherten Werte sichtbarer Blätter mit Zelladressen. Auch ausgeblendete Zeilen und Spalten eines sichtbaren Blatts können enthalten sein. Formeln werden nicht ausgeführt oder mitgeschickt. Ohne gespeicherten Wert entfällt die Formelzelle. Zahlen und Datumswerte erscheinen als Rohwerte. Für entpackte XML-Teile gilt ein eigenes Speicherbudget von 16 MiB. Vor dem Senden den extrahierten Inhalt durch Klick auf den Dateinamen prüfen.
- **Code** – Mit @ Dateien im Arbeitsordner auswählen und mit / einen verfügbaren Skill in den Text einsetzen. Die Dateiprüfung kann einen Zeilenbezug in den Entwurf übernehmen. Ein beendeter Auftrag kann fehlgeschlagene Prüfungen enthalten. Für beide Anbieter bleiben Dateiänderungen und Befehle getrennte Einzelfreigaben, sofern die geprüfte Laufzeit sie unterstützt.

Bis zu acht externe Anhänge sind möglich. Anhänge und eingelesene Projektdateien teilen sich ein Speicherbudget von 16 MiB. Bei gleichem Dateinamen erst entscheiden, welche Fassung bleiben soll. Erst das Senden übergibt die Inhalte an den Anbieter. Der lokale Chatverlauf speichert die Anhangsnamen. Die Antwort kann Inhalte wiedergeben.

## Planen und umsetzen

Im Menü **Berechtigungen** die Option **Plan** wählen und die Aufgabe beschreiben. Minimap fordert im Leseprofil eine Checkliste an. Schritte im Plan ändern, ergänzen, verschieben oder entfernen. Die Schritte mit der Antwort abgleichen, besonders bei einem unvollständigen Ergebnis. Minimap übernimmt bis zu 24 Schritte mit je 1.000 Zeichen.

Für die Umsetzung **Mit Dateifreigabe** oder **Erst fragen** wählen. Erst **Bestätigen und umsetzen** sendet die offenen Schritte an denselben Anbieter. Ein Häkchen gibt den gemeldeten oder von Hand gepflegten Fortschritt wieder. Testausgaben und Änderungen zusätzlich überprüfen. Nach einem Neustart bleibt der Plan erhalten und startet keinen Auftrag von selbst.

## Werkzeuge und Anweisungen

Unter **Kontext** die Werkzeugübersicht öffnen. Sie unterscheidet den bestätigten Funktionsumfang des Chats von lokalen Einträgen für das Projekt, den Nutzer und die Organisation. Eine gefundene Konfiguration belegt weder eine aktive Verbindung noch eine Ausführung.

Projektanweisungen lassen sich ausdrücklich in den Entwurf aufnehmen. Codex nutzt den Katalog der laufenden Session. Claude Code kann ausgewählte statische Anweisungen aus `.claude/skills/<Name>/SKILL.md` als Text erhalten. Eine Änderung nach der Auswahl erfordert eine neue Auswahl. Die native Integration interpretiert keine Hooks oder Shell-Einbettungen. Für Erweiterungen der Original-CLI kann die Übersicht einen separaten Terminal-Start öffnen. Dieser übernimmt weder den Chatverlauf noch Freigaben.

## Weiterarbeiten und Aufräumen

Mit **Strg+F** oder **Cmd+F** im fokussierten Chat suchen. Enter und Umschalt+Enter wechseln den Treffer. Escape schließt die Suche. Beim Bearbeiten oder Wiederholen landet die frühere Anweisung im Entwurf. Bezüge vor dem Senden erneut prüfen. Ein bestehender Entwurf wird nur auf Wunsch ergänzt.

### Lauf und Folgeaufträge

Die Werkzeugzeitleiste bündelt Lesevorgänge und Suchen. Befehle lassen sich aufklappen. Codex kann die Ausgabe bereits während des Laufs liefern. Claude Code liefert sie mit dem Ergebnis. Nur ein erfolgreicher neuer Lauf desselben Befehls im selben Ordner mit bestätigtem Exit-Code 0 hebt dessen Fehler in der Zusammenfassung auf.

Mit **Jetzt umlenken** geht eine Textkorrektur an den laufenden Codex-Auftrag, wenn der Anbieter die Funktion bestätigt. Ohne diese Möglichkeit bleiben **Einreihen** und **Unterbrechen**. Während einer offenen Entscheidung zuerst die Frage beantworten oder die Aktion prüfen.

Wartende Nachrichten lassen sich ändern, umordnen und entfernen. Ein Auftrag mit Einzelfreigaben wartet auf **Nächste senden** und passende Rechte. Nur eine laufend beobachtete erfolgreiche Folge im Leseprofil darf automatisch weiterlaufen. Entwurf, Bezüge und Warteschlange bleiben lokal gespeichert. Nach einem Neustart ist die Warteschlange pausiert. Externe Anhänge erneut auswählen und prüfen. Minimap speichert deren Namen, keine Dateiinhalte. Bei konkurrierenden Fassungen den gewünschten Entwurf auswählen.

### Änderungen prüfen und zurücknehmen

**Änderungen** in der Kopfzeile öffnet die Ansicht für einen Auftrag, die ganze Session oder den Git-Stand der Arbeitskopie. Zeilennummern wählen, bei Bedarf den Bereich erweitern und Kommentare gesammelt in den Entwurf übernehmen. Die Prüfung sendet nichts automatisch. In der Arbeitskopie eine Datei oder einen Abschnitt zum Commit vormerken oder die Vormerkung aufheben. Bei geändertem Stand den Vergleich aktualisieren.

**Abzweigen oder wiederherstellen** an einer eigenen Nachricht eröffnet einen unabhängigen Chat mit bearbeitbarem Text bis zu dieser Stelle. Das ursprüngliche Gespräch bleibt erhalten. Der neue Chat übernimmt keine Werkzeugausgaben, Freigaben oder Dateianhänge. Vor dem Senden den Text prüfen.

Dateien lassen sich gemeinsam mit der Abzweigung oder separat zurücksetzen. Nur passende Textstände bis 128 KiB mit überprüfter Änderung werden angeboten. Die letzten 32 nachgewiesenen Dateiaktionen bleiben bis zum Ende des App-Prozesses im Speicher. Änderungen über Shell-Befehle, spätere manuelle Bearbeitungen und nicht belegte Stände lassen sich so nicht zurücknehmen. Bei einem Konflikt hält die Wiederherstellung an, bereits bearbeitete Dateien bleiben zurückgesetzt.

### Git und GitHub

Unter **Änderungen** den Vergleich in der Arbeitskopie prüfen und Dateien oder Abschnitte vormerken. **Git & GitHub** zeigt Ordner, lokalen Branch, Basis und vorgemerkte Dateien. Den Vorschlag für die Commitnachricht bearbeiten, den Index prüfen und den Commit ausdrücklich bestätigen. Abweichende Stände erfordern eine Aktualisierung. Bei Hooks, vorgeschriebenen Signaturen oder laufenden Git-Vorgängen im Terminal weiterarbeiten.

Für GitHub ist ein eindeutiges Ziel auf github.com erforderlich. **Push** überträgt den geprüften Branch ohne erzwungenes Aktualisieren. **Pull Request** verwendet eigene Eingabefelder und eine weitere Bestätigung. GitHub-CLI zuvor im Terminal anmelden. Bei abweichender Basis zuerst den lokalen Stand aktualisieren und erneut prüfen. **Prüfungen und Reviews** lädt Rückmeldungen zum übertragenen Stand. Nur die ausgewählten Einträge werden als Zitate in den Entwurf übernommen. Sie lösen keinen Auftrag aus.

Eine Antwort lässt sich als neue Markdown-Datei im Projektstamm speichern und öffnen. Bei einem bestehenden Namen einen anderen wählen. Das Speichern ist eine ausdrückliche Aktion in Minimap und gibt dem Agenten keine Schreibrechte.

**Unterbrechen** stoppt den aktuellen Auftrag. Das Schließen eines Feldes entfernt die Ansicht. Zum Beenden einer freien Agenten-Session die Aktion in der Sessionübersicht verwenden. Unter **Beendet** kann nach dem Schließen aller Gesprächsfelder der lokale Minimap-Verlauf gelöscht werden. Dateien im Projekt, der CLI-Verlauf von Claude Code und Daten beim Anbieter bleiben erhalten. Die Codex-Abmeldung im Startdialog gilt für alle Fenster und ist während eines laufenden Codex-Auftrags gesperrt.
