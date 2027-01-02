# Die Work Backlog Factory einrichten

[Produktentwurf](work-backlog-factory.md) · [Ein Arbeitstag](work-backlog-factory-ablauf.md) · [Software-Design](work-backlog-factory-architektur.md)

**Ziel für die Einrichtung.** Vor dem Aktivieren kannst du am ersten echten Ticket ablesen, wer als Nächstes was tun darf, woran die Factory den Abschluss erkennt und wann sie dich braucht.

Entwurf für Nordlicht. Alle Namen, Kennungen und Prüfstände sind Beispiele. Hier wird weder ein Workflow veröffentlicht noch ein Agent gestartet.

## Was du im Work Backlog einstellst

Du öffnest **Work Backlog → Factory → Einrichten**. Bei einer aktiven Factory führt derselbe Einstieg zur laufenden Arbeit. Die Einrichtung öffnest du dort über **Ändern**.

### Wer führt die Arbeit aus?

Beide Wege stehen bei der Einrichtung gleichwertig zur Wahl. Die Betriebsart bestimmt, wer den Auftrag annehmen kann. Für einen schon übernommenen Auftrag bleibt die bestätigte Zuständigkeit maßgeblich.

| In der Vorschau | Lokal | Im Verbund |
| --- | --- | --- |
| Backlog und Inbox | Mia führt Prioritäten, Fragen und Abnahme. | Mia hat dieselbe Aufgabe in der Main-Factory. |
| Ausführung | Eigene Worker-Vorlage und Anzahl der Plätze wählen. | Verbundene Subfactories und erlaubten Umfang wählen. Kein Worker auf dem Tablet. |
| Was muss bereit sein? | Passende Vorlage, Rechte für den Workspace und eine getrennte Prüfung. Der lokale Weg braucht kein weiteres Konto. | Bestätigte Verbindung, zulässige Übergabe und überprüfbarer Anspruch. Pro Subfactory siehst du Erreichbarkeit, letzte Meldung und übernommene Arbeit. |
| Was fehlt? | „Umsetzen gesperrt · Schreibrecht fehlt.“ | „Backlog bereit · keine Subfactory verbunden.“ Du kannst weiter planen. Die Main-Factory startet keinen lokalen Ersatz. |

**Speichern** hält den Entwurf fest. Die Vorschau zeigt für `export/17`, wer übernehmen dürfte, was eine andere Factory sehen könnte und wo eine Antwort ankommt. **Aktivieren** bestätigt die Konfiguration. Das Teilen der Unterlagen und die Veröffentlichung des Drafts auf GitHub bestätigst du getrennt am Ticket. [Beide Wege am selben Beispiel](work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten)

**Vorschau bei geschlossenem Tablet.** Für den Verbund zeigt Minimap den [gemeinsamen Ort der Vergabe](work-backlog-factory-anspruch.md), die freigegebene Reihenfolge und die Rechte je Repository. Die Vorschau unterscheidet „Leitung offline · 2 Aufträge freigegeben“ und „Kanal nicht erreichbar · keine neue Übernahme“. Ein neuer Repository-Eintrag hat zunächst nur Leserecht.

### Nordlicht mit eigener Ausführung

| Einstellung | Nordlicht | Wirkung |
| --- | --- | --- |
| Arbeit | Finden vor Berichte. Im ersten Epic Suche vor Filter, im zweiten CSV-Export vor Druckansicht. | Die Factory zeigt den aktiven Ausschnitt des Backlogs und übernimmt die von dir bestätigte Reihenfolge. |
| Ticket-Workflow | „Vom Wunsch zur Abnahme“ · Fassung 1 | Legt für alle ausgewählten Epics und Features die Schritte, Rollen, Nachweise und Rückwege fest. |
| Orchestrator | Mia | Nimmt Eingänge entgegen, führt das Journal und entscheidet über den nächsten zulässigen Auftrag. |
| Worker-Vorlage | Produktarbeit · Revision 3 | Liefert getrennte Einsätze für Umsetzung, Korrektur und Prüfung. Die Vorlage ist keine laufende Session. |
| Gleichzeitige Arbeit | Ein Platz | Eine Prüfung belegt denselben Platz wie eine Umsetzung. Die Inbox bleibt dabei erreichbar. |
| Rückgabe | Eine automatische Korrektur mit frischer Prüfung | Bei einem weiteren Befund landen Stand und beide Befunde bei dir. |
| Veröffentlichung | Zuerst lokal | Über die Übertragung zu GitHub entscheidest du einzeln am Ticket. |

**Vorschau** zeigt die Wirkung ohne Änderungen. **Aktivieren** bestätigt die geprüfte Fassung, die Zuordnungen und den Umfang. Eine fehlende Berechtigung benennt den betroffenen Schritt und den dafür zuständigen Menschen. Die Vorschau selbst erteilt keine Rechte.

## Wie aus einer Rolle ein Einsatz wird

**Für beide Betriebsarten entschieden.** Es gibt einen gemeinsamen Standard für alle ausgewählten Epics und Features. Der Workflow verlangt Rollen. Die Factory schlägt passende Agenten und Worker-Vorlagen vor und zeigt, welche Schritte sie abdecken. Du kannst jeden Vorschlag vor der Aktivierung ändern. Die Abnahme bleibt bei einem Menschen.

| Rolle im Ablauf | Auswahl in Nordlicht | Bei `export/17` |
| --- | --- | --- |
| Orchestrator | Agent Mia | Erfasst die Kriterien mit Quellen, klärt Lücken und vergibt die Arbeit. Minimap kann vom Projektchat auf denselben Faden verweisen. |
| Worker | Worker-Vorlage „Produktarbeit“ · Revision 3 | U17 darf im zugeteilten Workspace schreiben. P17 prüft in einer eigenen Session mit weniger Rechten. U17.2 und P17.2 entstehen nur bei Bedarf. |
| Abnahme | Mensch | Erhält genau den geprüften Stand und seine Nachweise. |

Im Verbund prüft die Main-Factory, ob die Subfactory den Auftrag mit den geforderten Rechten und Nachweisen übernehmen kann. Die Subfactory besetzt die ausführenden Rollen selbst. Ihre internen Profile und Sessions bleiben bei ihr.

Die Vorlage benennt das Worker-Profil, die Arbeitsanweisungen und die unterstützten Einsatzarten. Der Schritt legt fest, welche davon zum Einsatz kommt. Ein Wechsel der Vorlage für zukünftige Arbeit ändert niemals den Owner eines vorhandenen Chats.

**Ein Standard, zwei Aufträge.** Bei der Suche prüft P08 anhand deiner Antwort auf Q8, ob archivierte Projekte ausgeschlossen sind. Beim Export prüft P17 die Spalte „Status“ anhand der [Regeln des Features](work-backlog-factory-ablauf.md#was-im-ticket-steht). Beide verwenden den Schritt „Prüfen“ aus Fassung 1. Jedes Ticket hat seinen eigenen Lauf, seine Kriterien und seine Belege. Ein Featurewechsel erfordert keine zweite Einrichtung.

**Mia oder Noah.** Dass Mia an Noah berichtet, macht Noah weder zum Stellvertreter noch zum Mitleser. Du kannst einen berechtigten Noah bei der Einrichtung als Orchestrator wählen. Diese Wahl gilt für die Factory. Minimap bleibt der projektweite Ansprechpartner. Eine in der Factory weitergegebene Frage erscheint im Projektchat mit derselben Kennung.

**Gegenprobe beim Einrichten.** Du wählst für die Rolle „Worker“ eine Vorlage, die nur lesen darf. Unter „Umsetzen“ erscheint „Schreibrecht für den zugeteilten Workspace fehlt“. Die Prüfung wäre möglich. Die Factory zeigt den gesamten Ablauf und bleibt im Entwurf. Die Auswahl der passenden Vorlage behebt den Konflikt. Es gibt keinen Wechsel auf ein stärkeres Profil im Hintergrund.

## Vorschau mit bestehenden Tickets

Die folgende Momentaufnahme spielt kurz vor dem [CSV-Wunsch](work-backlog-factory-ablauf.md#vom-eingang-bis-zur-abnahme). Die Nummern sind nur innerhalb ihres Features eindeutig. Die Übernahme vorhandener Tickets ist ein Vorschlag für die gemeinsame Prüfung.

| Ticket im gewählten Umfang | Bei Aktivierung | Fachlicher Grund |
| --- | --- | --- |
| `suche/08` · vorhandenes Paar, Frage Q8 offen | Bestehende Verknüpfung übernehmen, abwarten | Höchster Rang, aber die Frage ist noch offen. |
| `filter/04` · ohne Draft, abhängig von `suche/08` | Einen lokalen Draft ergänzen, den Einsatz zurückstellen | Eine Antwort auf Q8 allein schließt die Suche noch nicht ab. |
| `export/06` · gemeinsamer PR mit einem anderen Ticket | Verknüpfung beibehalten, Klärung anbieten | Keine automatische Aufteilung. |
| `druck/03` · von dir zurückgestellt | Außerhalb des aktiven Umfangs belassen | Das Feature allein hebt deine Entscheidung nicht auf. |

**Vor dem Aktivieren siehst du die Bilanz.** Zwei Tickets werden aufgenommen. Ein Draft ist vorhanden, einer würde lokal entstehen. Eine Zuordnung ist offen, ein Ticket bleibt außen vor. Es startet noch kein Worker und kein Branch wird gepusht.

**Nach dem Aktivieren im lokalen Beispiel.** Die Factory stellt die beiden lokalen Paare sicher und wartet ohne Modellaufruf. Jetzt schreibst du „Bitte ergänze den CSV-Export um eine Spalte für den Status“. Die Zuordnung ist eindeutig. Der Orchestrator legt `export/17` mit lokalem Draft an. Die Suche wartet noch, also darf U17 beginnen. Hättest du Q8 bereits beantwortet, würde beim nächsten freien Start die Suche gewinnen.

Vor jeder Vergabe werden Platz, Rechte, Rang und Ticketstand erneut geprüft. Eine Vorschau reserviert keinen Platz. Ändert sich während der Einrichtung der freizugebende Umfang, erscheint vor dem Aktivieren der Unterschied. Im laufenden Betrieb gelten Prioritätsänderungen beim nächsten Start.

## Was ein Schritt festlegt

Die Workflow-Fassung beschreibt den erlaubten Weg. Das Ticket zeigt die fachliche Spalte. Die Auswahl im Backlog entscheidet, wann der nächste Schritt einen Platz erhält. **Ein Ticket in `verify` kann auf die Prüfung, auf einen Menschen oder auf eine technische Klärung warten.** Die Spalte allein reicht für die Vergabe nicht aus.

| Schritt | Voraussetzung | Wer handelt | Ergebnis und Übergang |
| --- | --- | --- | --- |
| Zuordnen | Neuer, berechtigter Eingang mit Projektbezug | Orchestrator | Ist der Auftrag unklar, im Faden nachfragen. Bei eindeutigem neuen Auftrag im gewählten Feature sofort Ticket und lokalen Draft anlegen. Feedback gehört an den bestehenden Auftrag. |
| Kriterien festhalten | Lokales Paar vorhanden | Orchestrator | Belegte Regeln mit Quellen ins Ticket schreiben. Fehlt eine Regel, wartet das Paar in der Klärung. Erst mit vollständigen Kriterien wird es auswählbar. |
| Übergeben | `ready`, vollständiger Auftrag, zulässiger Empfänger, Auswahl gewonnen | Auftraggebende Factory | Die ausführende Factory bestätigt die Zuständigkeit. Ein ungeklärter Anspruch sperrt den Start. |
| Bereitstellen | Gültiger Anspruch, aktueller Stand, kein fremder Schreiber, freier Platz | Ausführende Factory | Arbeitskopie und Einsatz reservieren. Bestätigter Start führt nach `build`. |
| Umsetzen | `build` mit aktivem Schreibrecht | Worker U17 | Änderung, Kriterienbezug und Belege zu E1 liefern. Nach sicherer Übergabe nach `verify` und den Platz freigeben. |
| Prüfen | `verify`, E1 gesichert, neuer Platz zugeteilt | Worker P17 | Getrennte Session und isolierte Kopie. Urteil zu genau E1. Erfolg führt zur Abnahme, ein fachlicher Befund zur Korrektur, technische Fehler zur Klärung. |
| Korrigieren | Erster fachlicher Befund und noch kein Korrekturversuch | Worker U17.2 | Erneute Auswahl vor dem Start. `build` mit demselben Ticket und Draft, dann E2 sichern und P17.2 neu einplanen. |
| Entscheiden | Aktueller Stand mit Urteil oder erneutem Befund | Mensch | Bei Erfolg lokal abnehmen oder Feedback geben. Beim zweiten Befund die weitere Arbeit entscheiden. Der Platz bleibt frei. |

**Beispiel für die Übergabe.** Nach U17 liegt E1 vor. Der Ticket-Workflow wartet am Schritt „Prüfen“. Die Factory hat den Platz zurück. Ist Q8 inzwischen beantwortet, erhält U08 ihn zuerst. Erst eine erneute Vergabe für `export/17` startet P17. Das Verschieben der Karte nach `verify` löst keine zusätzliche Prüfung aus.

## Rechte pro Einsatz

Der Orchestrator bestellt beim System einen passenden Workspace, weist ihn zu und kann ihn nach der Rückgabe freigeben. Er erledigt keine Produktarbeit. Kein Worker erzeugt Worktrees, delegiert weiter oder veröffentlicht.

| Zulässige Handlung | Orchestrator | Umsetzung | Prüfung | Mensch |
| --- | --- | --- | --- | --- |
| Epic- und Feature-Ränge festlegen | bestätigten Auftrag ausführen | nein | nein | ja |
| Ticket und lokalen Draft anfordern, Arbeit verteilen | im aktivierten Umfang | nein | nein | ja |
| Kriterien aus belegten Regeln erfassen | mit Quellen | Lücke melden | Abweichung belegen | fachlich entscheiden |
| Produktdateien ändern | nein | nur im zugeteilten Workspace | nein | nach Übernahme |
| Stand, Belege und Befund melden | zusammenführen | eigene Lieferung | eigenes Urteil | einsehen und entscheiden |
| Rechte erweitern, abnehmen oder veröffentlichen | zur Entscheidung vorlegen | nein | nein | je Vorgang |

P17 darf freigegebene Prüfungen in einer isolierten Kopie ausführen. Die Lieferung bleibt unverändert. Testerzeugnisse bleiben getrennt. Das Ergebnis meldet P17 über den Auftrag zurück. Der zuständige Dienst schreibt den Beleg ans Ticket. So braucht der Prüfer kein allgemeines Schreibrecht am Projekt.

## Was sich am laufenden Betrieb ändern darf

| Änderung | Bereits aufgenommene Aufträge | Neue Aufträge |
| --- | --- | --- |
| Du verschiebst ein Epic oder Feature | Rang beim nächsten Start neu auswerten. Laufende Arbeit bleibt bestehen. | Aktuelle Reihenfolge. |
| Eine andere Vorlagenrevision soll gelten | Ursprüngliche Bindung beibehalten, sofern erlaubt und verfügbar. Sonst anhalten und Unterschied zeigen. | Erst mit bestätigter neuer Zuordnung verwenden. |
| Eine neue Workflow-Fassung liegt vor | Angefangene Läufe behalten ihren Bezug. Gezielter Wechsel erfordert eine Zuordnung der Schritte, Nachweise und Restversuche. | Erst die für diese Factory aktivierte Fassung einsetzen. Eine ausgesetzte Aktivierung erlaubt keinen Start. |
| Ein Recht entfällt | Weitere betroffene Aktionen sperren. Schreibrecht klären und gegen verspätete Ergebnisse absichern. | Unzulässiger Schritt bleibt gesperrt. |
| Du änderst die Betriebsart oder entfernst eine Subfactory | Laufende Arbeit anzeigen. Vor Neuvergabe die Rückgabe mit gesichertem Stand und abgegebenem Schreibrecht bestätigen. Bei ausstehender Antwort bleibt die Zuständigkeit sichtbar. | Nur an die neu bestätigten Ziele übergeben. |
| Du pausierst | Bereits begonnene Arbeit bis zum sicheren Stand führen. Fragen und Belege bleiben sichtbar. | Eingänge sichern, keine neuen Einsätze. |

Eine Änderung an der Factory zeigt den Unterschied vor dem Bestätigen. Neue Rechte, menschliche Abnahme und Veröffentlichung bleiben eigene Handlungen. Die Rollen und die Beispiele erweitern keine erteilten Rechte.

## Szenarien für das Designreview

- Du ersetzt Mia vor dem Aktivieren durch Noah. Gilt die Auswahl für beide Epics, ohne die Workflow-Fassung oder die Abnahmerolle zu ändern?
- Das Verhalten bei fehlendem Status ist offen. Siehst du den lokalen Draft und das Ticket mit genau einer Rückfrage, während der Worker für andere Arbeit frei bleibt?
- Die Vorlagenrevision könnte umsetzen, erlaubt aber keine isolierte Prüfung. Zeigt die Vorschau „Prüfen“ als Hindernis, bevor U17 startet?
- Ein anderes Fenster ändert die Zuordnung nach der Vorschau. Wird vor der Aktivierung der Unterschied sichtbar, ohne eine zweite Factory zu starten?
- Zwei Geräte antworten auf Q8. Wird nur die erste gültige Antwort wirksam und die andere als bereits beantwortet kenntlich?
- Ein vorhandener automatischer Prüfer reagiert ebenfalls auf `verify`. Welcher Dienst hat den Prüfauftrag für E1?
- P17.2 meldet einen erneuten Befund. Kommen E2 und beide Befunde einmal bei dir an, auch nach Neustart?
- E1 liegt lokal vor, GitHub ist nicht erreichbar. Kann die Factory die vereinbarte lokale Prüfung belegen, ohne einen GitHub-Status zu behaupten?
