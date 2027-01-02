# Ein Arbeitstag mit der Work Backlog Factory

[Zum Entwurf](work-backlog-factory.md) · [Software-Design](work-backlog-factory-architektur.md) · [Designticket](../issues/36-work-backlog-factory-entwerfen.md)

**Nordlicht · lokale Betriebsart.** Ein Platz steht für Umsetzung und Prüfung zur Verfügung. [Derselbe Wunsch im Verbund](work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten) zeigt, wer übernimmt und wie die Antwort zurückkommt. Alle Daten sind erfunden.

**So liest du den Verlauf.** J02 ist der zweite Eintrag im Journal. Q17 ist eine Rückfrage zu Ticket 17. U17 bezeichnet den Einsatz für die Umsetzung, P17 den für die Prüfung. E1 und E2 sind die aufeinanderfolgenden Lieferstände des Exports.

## Einrichtung im Work Backlog

[Einstellungen und Vorschau am vorhandenen Backlog](work-backlog-factory-konfiguration.md#vorschau-mit-bestehenden-tickets)

| Feld | Auswahl für Nordlicht |
| --- | --- |
| Factory | Nordlicht · lokaler Betrieb auf diesem Rechner |
| Ticket-Workflow | „Vom Wunsch zur Abnahme“, Fassung 1 für beide Epics und alle ausgewählten Features |
| Haupt-Orchestrator | Mia · fachliche Inbox, Journal, Ticketreihenfolge und Vergabe |
| Worker-Vorlage | Produktarbeit · ein Platz, nacheinander für Umsetzung und Prüfung |
| Priorität 1 | Epic „Finden“ · Feature „Suche“ vor „Filter“ |
| Priorität 2 | Epic „Berichte“ · Feature „CSV-Export“ vor „Druckansicht“ |
| Automatisch erlaubt | Im gewählten Umfang aufnehmen, lokale Drafts und Workspaces vorbereiten, Aufgaben verteilen und prüfen |
| Beim Menschen | Reihenfolge der Epics und Features, neue Rechte, GitHub je Ticket, Abnahme, Merge und Schließen |

Die Vorschau zeigt die gewählten Tickets und ausgeschlossene Arbeit mit Grund. Ein bereits laufender Autopilot bekommt keine neuen Aufträge und beendet seinen laufenden. Danach wird der Wechsel bestätigt. Auch ein wiederholtes „Aktivieren“ startet keine zweite Factory. Erst die aktivierte Factory darf den nächsten Schritt anfordern.

## Vom Eingang bis zur Abnahme

| Im Journal | Was die Person oder die Factory tut | Was sich ändert |
| --- | --- | --- |
| J01 · 09:00 | Die Suche hat Vorrang. Beim Ticket `suche/08` fehlt die Entscheidung „Auch archivierte Projekte durchsuchen?“. Mia gibt die Frage Q8 an dich weiter. | Der Worker hat den Zwischenstand gesichert und den Platz freigegeben. Das Epic „Finden“ hat aktuell keinen ausführbaren Schritt. |
| J02 · 09:01 | Du schreibst „Bitte ergänze den CSV-Export um eine Spalte für den Status.“ Das Feature beschreibt alle Fälle. | Mia ordnet den Wunsch zu und legt `export/17` mit dem lokalen Draft `pr-status` an. Sie übernimmt die Kriterien mit Quellen ins Ticket. Du siehst beide Links im Faden. |
| J03 · 09:01 | Die Auswahl überspringt die blockierte Suche. Die lokale Factory bestätigt den Anspruch. U17 bekommt Auftrag, Kriterien und Workspace für `export/17`. | Der Export läuft. Der Rang der Suche bleibt unverändert. Es gibt keinen Push. |
| J04 · 09:03 | Du beantwortest Q8 mit „Nur aktive Projekte“. | Die Suche ist wieder ausführbar. Du siehst „Als Nächstes · Suche“. U17 läuft weiter. Ein zweites Antwortereignis hat keine weitere Wirkung. |
| J05 · 09:06 | U17 liefert Stand E1 mit Beispieldatei und Testergebnis. | Jetzt sind die Prüfung von E1 und die Fortsetzung der Suche möglich. |
| J06 · 09:06 | Mia vergibt den Platz **an die Suche**. | U08 führt den gesicherten Stand fort. E1 bleibt zur Prüfung vorgemerkt. |
| J07 · 09:10 | U08 liefert S1. | Zwei Prüfungen sind ausführbar. „Finden“ hat weiter Vorrang. |
| J08 · 09:10 | P08 prüft S1 in einer frischen Session. | Der Platz ist während der Prüfung belegt. |
| J09 · 09:12 | P08 bestätigt S1. | Die Suche wartet auf deine Abnahme und benötigt keinen Worker. |
| J10 · 09:12 | Der Platz geht an P17, einen neuen Prüfeinsatz der Vorlage „Produktarbeit“. | P17 liest Auftrag und E1 in einer frischen Arbeitskopie. Eigener Chat, eigener Prüfauftrag, kein Schreibrecht am Produkt. |
| J11 · 09:15 | P17 bestätigt E1. Du öffnest „CSV-Export · bereit zur Abnahme“. | Du siehst Änderung, Nachweise und Urteil zusammen. „Lokal abnehmen“ erzeugt keine Veröffentlichung. Beide Tickets haben weiterhin ihren eigenen Draft. |

Die vorgestellten Zeiten sind Beispiele. Für die tatsächliche Entscheidung gelten die dauerhaft festgehaltene Reihenfolge der Änderungen und der letzte bestätigte Stand.

### Was im Ticket steht

Für `export/17` stellt Mia die folgenden Kriterien zusammen. Die Quellen sind erfundene Beispiele aus Nordlicht. Ein Klick auf eine Quelle soll zur betreffenden Regel in der verwendeten Fassung führen.

| Kriterium für U17 und P17 | Quelle | Nachweis am Lieferstand |
| --- | --- | --- |
| K1 · Nach den bisherigen Spalten folgt genau einmal „Status“, auch bei einer leeren Ergebnisliste. | Wunsch J02 und Feature CSV-Export, Fassung 4, Abschnitt „Spalten“ | Kopfzeile mit und ohne Daten vergleichen. |
| K2 · Aktive und abgeschlossene Projekte erhalten die Werte „Aktiv“ und „Abgeschlossen“. | Dasselbe Feature, Fassung 4, Abschnitt „Statuswerte“ | Je eine Zeile pro Zustand kontrollieren. |
| K3 · Hat ein Projekt keinen Status, bleibt sein Feld leer. | Dasselbe Feature, Fassung 4, Abschnitt „Fehlende Werte“ | Eine Zeile ohne Status enthält die letzte Spalte mit leerem Feld. |

Mia hat die Regeln ins Ticket übertragen. Die Nachweise stehen noch aus. U17 bekommt beim ersten Einsatz bereits den Umsetzungsauftrag. P17 prüft später dieselben Kriterien am gelieferten Stand.

### Wenn bei J02 eine Regel fehlt

Im zweiten Durchlauf fehlt der Abschnitt „Fehlende Werte“. Auftrag und Feature stehen fest. Die Factory bestätigt die Aufnahme sofort im Faden.

> **CSV-Export um Status ergänzen** · `export/17` · `pr-status` · lokal\
> **Wartet auf dich** · K1 und K2 sind belegt.\
> **Mia · Q17** · Was soll in der Spalte „Status“ stehen, wenn das Projekt keinen Status hat?

Das Ticket steht auf `needs-info` in der Spalte `clarify`. Der lokale Draft bleibt verknüpft. Es gibt keinen Einsatz U17 und der Worker-Platz bleibt frei. Die Factory darf andere ausführbare Tickets wählen.

Du antwortest „Bitte einen Gedankenstrich eintragen.“ Mia ergänzt am selben Ticket K3 mit dem erwarteten Wert „–“ und der bestätigten Antwort auf Q17 als Quelle. Jetzt kann die Factory `export/17` bei der nächsten Vergabe auswählen. Ist Q8 inzwischen beantwortet, hat die Suche Vorrang. Ein zweites Zustellereignis zu Q17 erzeugt weder ein zweites Paar noch einen zweiten Einsatz.

### Was du bei der Abnahme siehst

> **CSV-Export um Status ergänzen**\
> `export/17` · `pr-status` · Stand E1 · lokal\
> **Ergebnis** – Die CSV enthält eine Spalte „Status“. Die übrigen Spalten behalten ihre Reihenfolge.\
> **Belege von U17** – Beispiel mit aktiven und abgeschlossenen Projekten, Tests für den Export mit und ohne Daten.\
> **Prüfurteil von P17** – E1 geprüft. Spaltennamen und Werte stimmen mit den Kriterien überein.\
> **Entscheidung** – Lokal abnehmen · Änderung anfordern · Selbst übernehmen\
> **Veröffentlichung** – Nur lokal · Auf GitHub veröffentlichen …

Das Prüfurteil bezieht sich auf den bestätigten Stand E1. Ändert sich die Lieferung auf E2, bleibt das Urteil zu E1 im Verlauf. Die Abnahme von E2 wartet auf eine neue Prüfung. Die Veröffentlichung kann auch vor der Abnahme als Draft erfolgen. Sie ersetzt weder Prüfung noch Abnahme.

### Wenn P17 einen Fehler findet

Im selben Beispiel fehlt bei einem leeren Export die Überschrift „Status“. P17 meldet den Gegenbeleg zu E1. Der Auftrag bleibt `export/17` mit Draft `pr-status`. Es gibt noch keine Abnahme.

| Einsatz | Auftrag und Beleg | Was danach möglich ist |
| --- | --- | --- |
| P17 | Fehlende Überschrift mit Beispieldatei und betroffener Anforderung belegen | Die Korrektur nimmt an der nächsten regulären Auswahl teil. |
| U17.2 | Nur den Befund korrigieren, Test für den leeren Export ergänzen, E2 liefern | E1 bleibt im Verlauf. Ein neuer Prüfauftrag referenziert E2 und dieselben Kriterien. |
| P17.2 | In einer neuen Session den leeren und den gefüllten Export an E2 prüfen | Bei Erfolg erhältst du E2, Belege und Urteil gemeinsam. Kommt „Status“ nun doppelt vor, siehst du E2 und beide Befunde. |

**Die Grenze liegt bei einer automatischen Korrektur.** Nach einem weiteren Befund erhältst du im selben Faden den aktuellen Stand E2 und die Befunde zu E1 und E2. Das Ticket wartet auf deine Entscheidung. Wiederholte Ereignisse, ein Neustart und eine neue Session setzen den Zähler nicht zurück. Andere ausführbare Tickets laufen weiter.

## Welcher Einsatz startet

Der Mensch bestimmt die Reihenfolge der Epics und die Reihenfolge der Features je Epic. Mia darf innerhalb dieser Ordnung Tickets priorisieren. Die Auswahl gilt **bei jedem freien Start**, auch wenn der nächste Schritt eine Korrektur oder Prüfung ist.

1. **Darf überhaupt ein Einsatz starten?** Aktiv, nicht pausiert, kein konkurrierender Autopilot, Platz frei, Workflow-Fassung und Rechte gültig. Sonst bleibt der Grund sichtbar.
2. **Welche Schritte sind ausführbar?** Für jedes aufgenommene Ticket müssen Voraussetzungen, Abhängigkeiten, Rolle, erlaubte Spalte und lokaler Draft passen. Eine offene Frage, ein fremder Schreiber, eine ausstehende Abnahme oder ein ungeklärter Start sperrt den betroffenen Schritt. Ein belegter Platz bleibt belegt, bis der Einsatz sicher beendet oder übergeben ist.
3. **Welches Epic und Feature gewinnen?** Erstes vom Menschen priorisiertes Epic mit ausführbarer Arbeit, darin das erste ausführbare Feature. Ein nicht eingeplanter Bereich rückt nie selbständig nach.
4. **Welches Ticket darin?** Zuerst Tickets, deren Abschluss andere eingeplante Tickets freigibt. Bei gleichem Ergebnis hat bereits begonnene Arbeit Vorrang. Dazu zählen auch Fortsetzungen nach einer Frage, Korrekturen und Prüfungen. Bei weiterem Gleichstand gewinnt der älteste Auftrag. Sein erster Eingang im Journal behält seine Position über alle Versuche hinweg.
5. **Gilt die Auswahl noch?** Direkt vor Vergabe prüft die Factory Rangfassung, Ticketstand, zulässigen Schritt und Platz erneut. Eine geänderte Auswahl verwirft die Reservierung vor dem Start. Erst ein bestätigter Start belegt den Auftrag mit einem Einsatz. Ein unklarer Start hält den Platz gesperrt.

Eine Vorrangregel innerhalb des Features darf nie den Rang eines anderen Features überstimmen. Ein Beispiel für den sichtbaren Auswahlgrund lautet „CSV-Export ist dran. Suche wartet auf deine Entscheidung Q8. Filter hat kein bereites Ticket.“ Das Journal hält die übersprungenen Kandidaten mit Grund fest, ohne die Reihenfolge des Menschen zu verändern.

### Drei Varianten am selben Zeitpunkt

| Änderung vor J05 | Was nach der Lieferung von E1 an die Reihe kommt | Grund |
| --- | --- | --- |
| Q8 bleibt offen | Frischer Prüfeinsatz für E1 | Im ersten Epic ist kein Schritt frei. |
| Q8 ist beantwortet | Suche fortsetzen | Das höher priorisierte Epic ist wieder frei. |
| Q8 ist beantwortet, du setzt Berichte vor Finden | Frischer Prüfeinsatz für E1 | Deine neue Reihenfolge gilt ab diesem Start. |

Liegt zusätzlich ein bereites Filter-Ticket vor, hat es vor dem Export Vorrang, solange „Finden“ zuerst kommt und die Suche blockiert ist. Die Factory wählt das erste **ausführbare** Feature innerhalb des Epics.

### Drei Tickets im selben Feature

Im Feature CSV-Export ist jetzt ein Platz frei. Alle drei Tickets sind ausführbar. Die Beispieleingänge sind nach ihrem ersten Eintrag im Journal nummeriert.

| Auftrag | Stand | Auswahlgrund |
| --- | --- | --- |
| 21 · Spalten definieren | Neu, gibt ein anderes Ticket frei | Kommt zuerst, auch wenn 17 fast fertig ist. |
| 17 · Status ergänzen | Begonnen, Prüfung offen | Kommt vor einem neuen Ticket ohne abhängige Arbeit. |
| 12 · Dateinamen ändern | Neu, ältester Auftrag | Steht aktuell hinter 17. Wären beide begonnen und gäben keine weitere Arbeit frei, käme 12 zuerst. |

Nach jedem Einsatz wird neu ausgewählt. Erst wenn 21 tatsächlich abgeschlossen ist, kann der abhängige Schritt ausführbar werden. Die Tabelle erklärt die Entscheidung bei gleichbleibenden Voraussetzungen.

## Was aus einer Nachricht wird

| Eingang | Aktion und Antwort |
| --- | --- |
| „Bitte verbessere den Export.“ | Eine Journalzeile und eine gezielte Frage im selben Faden, etwa „Welche Information fehlt in der CSV?“. Kein leeres Ticket. Die Antwort konkretisiert denselben Eingang. |
| „Ergänze die Spalte Status.“ mit eindeutigem Bezug | Auftrag und lokales Paar sofort anlegen. [Fehlt eine Regel](#wenn-bei-j02-eine-regel-fehlt), fragt Mia am Ticket nach. Bei unklarer Zielzuordnung oder mehreren ähnlich klingenden Tickets zuerst den Bezug klären. |
| „Bei leeren Werten bitte einen Gedankenstrich.“ als Antwort auf `export/17` | Feedback mit Bezug und Fassung anhängen. Vor dem Start Kriterien aktualisieren. Während eines Einsatzes am nächsten sicheren Punkt abgleichen. Ein neuer Prüfstand benötigt ein neues Urteil. |
| „Berichte vor Finden.“ von dir in der lokalen Inbox | Die betroffenen Epics und die neue Reihenfolge anzeigen, Rang ändern, Anlass protokollieren und neu auswählen. Keine neue Aufgabe. Eine Bitte eines Workers ändert den Rang nicht. |
| „Das hat geklappt, danke.“ | Als Rückmeldung vermerken. Keine Gegenfrage, kein Arbeitsauftrag, keine automatische Abnahme. |
| „Bitte veröffentlichen.“ als unbestätigte Kanalnachricht | Am betroffenen Ticket die persönliche Veröffentlichungsaktion anbieten. Ohne Bestätigung am konkreten Ziel wird nichts übertragen. |

## Gegenproben vor einer Umsetzung

| Fall | Erwartete Beobachtung |
| --- | --- |
| J02 kommt zweimal oder wird nach Neustart erneut zugestellt | Eine Aufnahme, ein Ticket, ein Draft, höchstens ein aktiver Einsatz für den Schritt. |
| Ich beantworte Q17 auf dem iPhone. Gleichzeitig kommt die Antwort über die Factory-Inbox an. | Eine bestätigte Antwort am bestehenden Auftrag, eine neue Kriterienfassung und höchstens eine Vergabe. Das Journal enthält beide Zustellwege. |
| Q17 ist offen, die App startet neu und der Worker ist frei | Dasselbe Ticket und derselbe Draft bleiben in Klärung. Die Frage ist einmal sichtbar. Das Ticket nimmt erst mit einer klärenden Antwort und aktualisierten Kriterien an der Auswahl teil. |
| Die App stoppt nach dem Erstellen des Ticketpfads | Beim Wiederanlauf dieselbe Anlage vervollständigen. Solange Ticket und Draft nicht zusammenpassen, gibt es keinen Worker-Start. |
| Ein Ticket hat bereits einen Draft mit mehreren Tickets | Bestehende Verknüpfungen bleiben stehen. Die Factory legt keinen zweiten Draft an und fragt nach dem Umgang mit der gemeinsamen Arbeit. |
| Der Prozess bricht zwischen Startanfrage und Bestätigung ab | Lauf und Session abgleichen. Bei unklarem Ausgang weder einen zweiten Worker starten noch den Platz freigeben. |
| P17 und P17.2 finden je einen Fehler | Nur eine automatische Korrektur. Aktueller Stand E2 und beide Befunde im selben Faden. Kein dritter Umsetzungseinsatz, kein zweiter Draft. |
| Der einzige Worker kann die nötige Trennung für die Prüfung nicht einhalten | „Prüfung nicht möglich“ mit Grund. Kein positives Ersatzurteil aus der Umsetzung. |
| Pause während U17 | U17 darf bis zum sicheren Ende arbeiten. Keine Prüfung und kein nächster Start, bis du fortsetzt. Neue Eingänge bleiben im Journal. |
| Du übernimmst während U17 | Erst Zwischenstand und Ende des bisherigen Schreibrechts bestätigen. Ab dann gehört die Bearbeitung dir. Eine verspätete Lieferung verändert deinen Stand nicht. |
| Du schreibst direkt in den Worker-Chat | Der Chat bleibt dem Worker zugeordnet. Die Factory kann ihn nicht mehr von sich aus anhalten. Ein Eintrag im Factory-Faden oder eine Antwort auf Q8 allein hat diese Wirkung nicht. |
| Eine Bestätigung für `export/17` liegt vor, im Dialog wurde inzwischen das Ziel geändert | Die Bestätigung passt nicht mehr. Die Vorschau wird erneuert. Für `suche/08` besteht keinerlei Freigabe. |
| Alle Kandidaten warten, ein Worker sendet nur einen Status oder der Ereignisstrom spielt alte Einträge ein | Die Factory zeigt den Grund und wartet ohne neue Modellaufrufe. Nach einem fachlich relevanten Ereignis wird einmal neu bewertet. |
| KI ist ausgeschaltet | Lokale Sicht, manuelle Erfassung, Zuordnung und Übernahme bleiben nutzbar. Es gibt keinen heimlichen Wechsel des Anbieters und kein erfundenes Prüfurteil. |
