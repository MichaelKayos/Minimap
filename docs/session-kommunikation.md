# Sessions aus einem nativen Chat koordinieren

Vor dem Release möchtest du wissen, ob die Migration umkehrbar ist und der Checkout funktioniert. Die Migration läuft bereits. Für den Checkout brauchst du eine unabhängige Prüfung. So sammelst du beide Antworten im selben Chat.

## Einen Ausgangschat wählen

Öffne über **Mit Optionen** eine neue Session mit der Session-Art **Chat**. Als Agentenrolle kannst du im freien Start **Chief of Staff** für Entscheidungen oder **Orchestrator** für die Aufteilung und Prüfung von Aufgaben wählen. Die Rollenanweisung ist einsehbar. Auch ein bestehender Chat kann Ausgangspunkt sein. Eine Rolle allein erteilt keine Freigabe.

## Empfänger wählen

- Ohne Adressat geht deine Eingabe an den Agenten im aktuellen Chat.
- Für eine **Direktnachricht** öffnest du über **Sessions → Nachricht senden** die Zielauswahl. Auch über `@` und **Sessions** erreichst du sie. Suche nach „Migration“, wähle mit den Pfeiltasten und bestätige mit Enter. Frage etwa „Ist der Rollback geprüft?“ und kontrolliere in der Vorschau das Ziel. **Direkt senden** startet dort einen eigenen Auftrag. Laufende Arbeit und offene Freigaben haben Vorrang. Solange eine Nachricht wartet, kannst du sie zurückziehen.
- Für eine **Subsession** wählst du **Sessions → Neue Subsession**. Gib der Session einen Namen wie „QA“ und prüfe Rolle, Anbieter, Modell und Arbeitsordner. **Zum Entwurf hinzufügen** bereitet das Ziel vor. Erst nach der Vorschau startet **Session starten** die verknüpfte Session.
- Für ein **Council** wählst du **Sessions → Council einberufen**. Markiere „Migration“ und wähle zusätzlich „QA“ oder lege sie über **Neue Subsession** an. Stelle beiden dieselbe Frage und kontrolliere die Empfänger. Nach dem Bestätigen beantwortet jede Session die Frage unabhängig.

Die Zustellung verwendet native Chats im selben Projektordner und Lesezugriff. Auch bei gleichem Namen kannst du Sessions an Kennung und Arbeitsordner unterscheiden. Die Sessions erhalten die Nachricht einschließlich gewählter Zitate. Der übrige Ausgangsverlauf, Entwürfe und die anderen Stimmen bleiben privat. Entferne Anhänge und Dateiverweise vor dem Versand. In Terminals wird nichts eingegeben.

## Antworten auswerten

Mit **Jetzt zusammenführen** gibst du die vorliegenden Beiträge dem Agenten im Ausgangschat zur Auswertung. Fehlt noch eine Stimme, entsteht ein Zwischenstand. Sobald weitere Antworten vorliegen, bezieht **Empfehlung aktualisieren** sie ein. Unter **Frühere Zwischenstände** kannst du vergleichen, warum sich die Empfehlung geändert hat. Die Aktualisierung fragt die Teilnehmer nicht erneut.

Fragen und Freigaben bearbeitest du in der betreffenden Session. **Zurückziehen** beendet keine bereits laufende Arbeit. Bei einer fehlgeschlagenen Zustellung fordert **Erneut anfragen** nur diese Stimme an. Öffne bei **Unklar** zuerst den Zielverlauf, um einen Doppelauftrag zu vermeiden.

## Den Agenten beauftragen

Die Werkzeuge für autonome Delegation sind für neue native Codex-Gespräche mit dem App-Server 0.175.0 geprüft. Die Werkzeuge werden beim Gesprächsstart registriert. Fehlen sie in einem älteren Chat, öffne für die Koordination einen neuen Codex-Chat. Bestehende native Sessions im selben Projektordner kannst du weiterhin als Empfänger einbeziehen.

Mit `@` und Tab wechselst du von den Dateitreffern in die Sessionsuche. Eine E-Mail-Adresse bleibt Teil des Nachrichtentexts.

**Delegation** legt fest, welche bestehenden Sessions der Agent selbst befragen darf. **Neue Sessions starten** erlaubt zusätzlich Starts bei demselben Anbieter, mit demselben Konto und im selben Arbeitsordner. Wähle nur die nötigen Ziele und bestätige **Für diese Session erlauben**. Die Freigabe erweitert weder Datei- noch Shellrechte. Weitere Sessions benötigen eine eigene Freigabe. Die automatische Delegation braucht einen Anbieter mit entsprechenden Werkzeugen. Wenn diese fehlen, kannst du die Ziele selbst auswählen.

Schreibe dann ohne Adressat zum Beispiel „Hol Einschätzungen von Migration und QA ein. Können wir am Freitag veröffentlichen?“ Der Agent darf zehn Aktionen nutzen, davon höchstens drei neue Starts. Zwei Aufträge können gleichzeitig laufen. Ein Council mit zwei Stimmen und einer Auswertung kostet drei Aktionen. Das Restbudget siehst du unter **Delegation**.

Die Freigabe gilt bis zu acht Stunden und endet spätestens mit dem Neustart. **Widerrufen** verhindert weitere automatische Starts und Fortsetzungen. Laufende Arbeit bleibt erhalten. Du kannst die Ergebnisse selbst lesen und auch nach Erreichen des Limits direkt schreiben. Nach einem Neustart kontrollierst du pausierte Nachrichten und entscheidest mit **Zustellung fortsetzen**, ob sie noch nötig sind.
