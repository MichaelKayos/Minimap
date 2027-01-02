# Ein Auftrag, zwei Betriebsarten

[Work Backlog Factory](work-backlog-factory.md) · [Einrichtung](work-backlog-factory-konfiguration.md) · [Datenmodell](work-backlog-factory-architektur.md#datenmodell-und-zuständigkeit) · [Ticket 49](../issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md)

**Entscheidung vom 01.01.2027** · „Beide Betriebsarten sind gleichwertig und sollen dieselben Übergaben verwenden.“

Du beauftragst die Factory im Projektchat. Am Ticket siehst du, **wer die Arbeit übernommen hat, was auf dich wartet und welcher Stand geprüft wurde**. Das gilt auch, wenn du das Handy zwischendurch schließt. Die folgenden Regeln sind ein Designvorschlag.

| | Lokale Factory | Main-Factory mit Subfactories |
| --- | --- | --- |
| Wer ordnet die Arbeit? | Mia führt die Inbox und ordnet die Tickets nach deinen Prioritäten. | Mia macht dasselbe auf dem Tablet. Die Main-Factory hat keine Worker. |
| Wer liefert? | Dieselbe Factory führt den Auftrag mit ihren eigenen Workern aus. Ein Platz genügt für Umsetzung und anschließende Prüfung. | Eine der verbundenen Subfactories übernimmt den Auftrag. Im Beispiel arbeiten zwei in getrennten Cloud-Konten. Jede organisiert ihre Einsätze selbst. |
| Wo ist die Übergabe belegt? | Im lokalen Projekt. Ein Journal reicht. Es braucht weder einen Netzaufruf noch eine Nachricht von Mia an sich selbst. | Am vereinbarten gemeinsamen Ort. Jede Factory schreibt ihr eigenes Journal und teilt die für den Auftrag freigegebenen Angaben. |
| Was bekommst du? | Ergebnis, Prüfurteil, Belege und offene Punkte im ursprünglichen Faden. | Dieselbe Rückgabe. Du brauchst keinen Zugriff auf die internen Chats der Subfactory. |

## Vier gemeinsame Übergaben

Die **auftraggebende Factory** führt den Wunsch und die Priorität. Die **ausführende Factory** verantwortet die Lieferung. Lokal übernimmt eine Factory beide Rollen. Der Anspruch gilt für den Auftrag. Jeder beteiligte Chat behält seinen Owner.

| Vorgang | Was festgehalten wird | Wann es weitergeht |
| --- | --- | --- |
| **1 · Übergeben** | Auftrag, Ticket oder vereinbartes Paket, lokaler Draft, Basis, Workflow, prüfbare Kriterien mit Quellen, erforderliche Belege und freigegebener Umfang. | Ein vollständiger Auftrag kommt in die [Auswahl](work-backlog-factory-ablauf.md#welcher-einsatz-startet). Bei einer offenen Pflichtfrage bleibt das Paar sichtbar und wartet. |
| **2 · Übernehmen** | Genau eine ausführende Factory bestätigt ihren Anspruch auf den angebotenen Stand. Der Nachweis nennt Auftrag, zuständige Factory und welche Vergabe gilt. | Erst nach bestätigtem Anspruch darf die zuständige Factory einen Einsatz mit Workspace und begrenzten Rechten vergeben. Sie behält die Verantwortung auch zwischen zwei Einsätzen. |
| **3 · Fragen und antworten** | Eine Frage mit Kennung, Arbeitsbezug, Empfehlung, wartendem Schritt und aktuellem Empfänger. Die bestätigte Antwort nennt dieselbe Frage und ihre Quelle. | Der direkte Orchestrator klärt die Frage oder reicht sie unverändert weiter. Erst die wirksame Antwort löst die Blockade. Bei Bedarf werden die Kriterien am selben Ticket ergänzt. |
| **4 · Ergebnis melden** | Auftrag, zuständige Factory, Basis, Kriterienfassung, Lieferstand, Änderung, unabhängiges Urteil, Belege und offene Punkte. | Stimmen Bezug und Nachweise, erscheint einmal „Bereit zur Review“. Fehlt ein Nachweis oder gibt es erneut einen Befund, zeigt die Inbox den Grund und die nötige Entscheidung. |

Rückfragen gibt es nur bei Bedarf. Jede neue Frage erhält eine eigene Kennung. Empfangsbestätigungen, Fortschrittsmeldungen und das Lesen des Journals lösen keinen weiteren Agentenlauf aus.

## Derselbe CSV-Auftrag in beiden Betriebsarten

> „Bitte ergänze den CSV-Export um eine Spalte für den Status.“

**Vor der Übergabe.** Mia legt `export/17` und den lokalen Draft `pr-status` sofort an. Die [Regel für Projekte ohne Status](work-backlog-factory-ablauf.md#wenn-bei-j02-eine-regel-fehlt) fehlt. Auf Q17 antwortest du „Bitte einen Gedankenstrich eintragen.“ Mia ergänzt K3 mit dieser Quelle. Jetzt darf die Factory das Ticket auswählen.

| Am Ticket | Lokal | Mit zwei Subfactories |
| --- | --- | --- |
| Übergeben | Der lokale Koordinator bietet den geklärten Auftrag an. | Nach Freigabe für den gemeinsamen Kanal ist derselbe Auftrag dort sichtbar. Der Draft bleibt lokal. |
| Übernommen | Die Factory bestätigt die Zuständigkeit und teilt dem Umsetzungseinsatz U17 den Workspace zu. | Die Subfactories A und B greifen gleichzeitig zu. A erhält den bestätigten Anspruch. B wählt die nächste ausführbare Arbeit. |
| Rückfrage Q18 | U17 findet pausierte Projekte. Mia findet in den Quellen keine Regel und fragt dich. | Der Orchestrator von A kann die Frage ebenfalls nicht klären. Er reicht Q18 über Mia an dich weiter. |
| Antwort | Du antwortest „Ja, bitte Pausiert verwenden.“ Mia ergänzt K4. | Dieselbe Antwort erreicht A unter Q18. Auch bei doppelter Zustellung wird K4 nur einmal ergänzt. |
| Geprüfter Stand E1 | Ein eigener Prüfeinsatz P17 prüft die Änderung in einer frischen Session. | A liefert Änderung, Urteil und Nachweise zu E1. Die Main-Factory gleicht sie mit dem Auftrag ab. |

**Was du am Handy siehst**

> **Mia · Q18 · CSV-Export wartet auf dich**\
> Welcher Wert soll bei pausierten Projekten in der Spalte „Status“ stehen? Ich schlage „Pausiert“ vor.

Nach deiner Antwort und erfolgreicher Prüfung folgt im selben Faden die Meldung.

> **CSV-Export um Status ergänzen · Bereit zur Review**\
> `export/17` · `pr-status` · E1 · K1 bis K4 geprüft\
> Die neue Spalte zeigt „Pausiert“ bei pausierten Projekten und „–“ bei fehlendem Status.\
> **Belege ansehen** · **Feedback geben** · **Abnehmen**

Ein erster fachlicher Befund erlaubt genau eine Korrektur mit neuer Prüfung. Bei einem zweiten Befund gehen beide Befunde und der aktuelle Stand an dich. Eine Rückgabe zur Nacharbeit bleibt am selben Auftrag. Erst ein neu geprüfter Stand ergibt eine neue Meldung. Abnahme, GitHub-Veröffentlichung, Merge und Schließen bleiben getrennte Entscheidungen.

## Ein Nachweis je Auftrag

**Vorschlag zum Abgleich mit [PR 43](https://github.com/Luis85/Minimap-Fork/pull/43).** Die Factory ordnet Tickets. Ein ausdrücklich gebildetes Paket fasst eng zusammengehörige Tickets für eine gemeinsame Lieferung zusammen. Es steht am Rang seines obersten Tickets. Alle Mitglieder müssen ausführbar und für dasselbe Ziel freigegeben sein. Der Anspruch umfasst das ganze Paket. Ein schon beanspruchtes Ticket darf keinem anderen Paket beitreten. Der PR bündelt die Lieferung und hat keinen eigenen Rang.

Für einen einzelnen Wunsch reicht das lokale Paar. Ein Paket verweist auf die beteiligten Tickets und ihre Drafts. Bestehende Verknüpfungen bleiben erhalten. Die Freigabe eines Tickets erlaubt weder die Weitergabe noch die Veröffentlichung eines anderen.

| Fall | Regel für beide Betriebsarten |
| --- | --- |
| Zwei Bewerber oder Rücknahme während der Übernahme | Beide Versuche können im Verlauf stehen. Nur der erste gültige Übergang wirkt. Vor der Übernahme kann der Auftraggeber zurückziehen. Danach ist eine bestätigte Rückgabe nötig. |
| Main-Factory offline, Git erreichbar | Die Subfactories übernehmen die [nächste freigegebene Arbeit](work-backlog-factory-anspruch.md#nordlicht-am-abend). Offene Entscheidungen warten. |
| Antwort auf die Übernahme fehlt | „Übernahme klären“. Den vorhandenen Nachweis lesen. Ohne eindeutigen Ausgang bleibt die Arbeit gesperrt. Kein weiterer Start, auch nach einem Neustart. |
| Frage wartet, ein anderer Auftrag ist bereit | Nach Sicherung des Zwischenstands und Ende des Schreibrechts wird der Platz frei. Der Anspruch bleibt bestehen. Eine Antwort führt zurück zur normalen Auswahl. |
| Pause, Wechsel der Betriebsart oder Ausfall des Vergabeorts | Keine neue Vergabe für die betroffene Arbeit. Vor einem Wechsel Stillstand, gesicherten Stand und Ende des bisherigen Schreibrechts bestätigen. Eine Frist allein gibt das Ticket nicht frei. |
| Verspätete Lieferung oder geänderte Kriterien | Den Beleg im Verlauf erhalten. Eine abgelöste Vergabe, alte Kriterien oder eine andere Basis dürfen den aktuellen Stand nicht ersetzen. |
| Erneute Zustellung an Handy, Inbox oder Projektchat | Dieselbe Frage oder Meldung aktualisiert dieselbe Handlung. Eine widersprüchliche Antwort bleibt zur Klärung sichtbar. |

## Was lokal bleibt

Die lokale Factory reserviert die Arbeit im Projekt. Im Verbund braucht es einen **gemeinsamen, überprüfbaren Anspruch**, bevor eine Subfactory beginnt. Der [Git-Kanal](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/specs/kanal-in-der-inbox.md) ist ein vorgeschlagener Übertragungsweg für externe Sessions. Ein Eintrag im Kanal belegt für sich allein weder Zuständigkeit noch Rechte. [Ticket 25](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/25-kanalformat-als-vertrag.md) beschreibt das Format. Der [Vorschlag für die Vergabe](work-backlog-factory-anspruch.md) trennt die Zuständigkeit für ein Paket vom Startrecht eines einzelnen Workers.

Das Teilen von Ticket und ausgewählten Unterlagen braucht eine Freigabe für Ziel, Empfängerkreis und Inhalt. Private Chats, Zugangsdaten, Kontonamen und lokale Pfade bleiben außerhalb des Austauschs. Fällt der Git-Kanal aus, laufen unabhängige lokale Aufträge weiter. Neue Einsätze für geteilte Arbeit warten auf den Abgleich. Ein Wechsel zu lokaler Ausführung geschieht nie stillschweigend.

**Prüfidee für das Designreview.** Spiele die Tabelle zweimal durch, einmal ohne Netzwerk und einmal mit zwei konkurrierenden Subfactories. Vergleiche Ticket, Draft, K1 bis K4, beide Antworten und die Meldung zu E1. Zuständigkeit und Ort der Nachweise unterscheiden sich. Für dich bleiben die Entscheidungen und das sichtbare Ergebnis gleich.
