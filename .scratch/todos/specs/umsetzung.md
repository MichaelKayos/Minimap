# Persönliche Todos umsetzen

Gültig für die Tickets 02 bis 35. Maßgeblich sind die Abnahme von [01](../issues/01-clickdummy-todos.md) auf PR 61, Stand `0589ed18f`, und die drei nachfolgenden Entscheidungen zum echten Inbox-Betrieb (Q21–Q23). Ältere Discovery-Hypothesen sind keine Umsetzungssperren. Bei Abweichungen des simulierten Chats gelten Q20–Q23.

Der [Abgleich mit dem Clickdummy](abdeckung.md) ordnet die Bedienwege ihren Tickets zu und grenzt die Simulation ab. Die Beispiele dort sind Prüfdaten. Für die Baufolge gilt die Tabelle am Ende dieses Plans.

## Entscheidungen

### Q01 · Produkt und Referenz

Persönliches Planungswerkzeug pro Umgebung für Entwickler. Der abgenommene [Clickdummy](../prototype/todos/clickdummy.html) und seine [Anleitung](../prototype/todos/README.md) bestimmen die Abläufe. Der Plan konkretisiert sie für die App. Keine Prototyp-Leiste, Testdaten, statischen Dateilisten oder simulierten Antworten ausliefern. Alle sichtbaren Texte einschließlich Fehlern und zugänglicher Namen über die deutschen und englischen Kataloge. Status immer als Wort, keine Amber-Warnung oder zusätzliche Zählung in „braucht dich“ durch Todos.

### Q02 · Eigentum und Ablage

Private Daten einschließlich Einstellungen und lokaler Chat-Zuordnungen im Nutzerdatenordner unter dem kanonischen Hauptordner der Umgebung. Git-Worktrees teilen diese Daten, unabhängige Klone bleiben getrennt. Ohne Git zählt der geöffnete Ordner. Trennung von Workflow-Markdown und Claude-Konfiguration. Der Hauptprozess autorisiert den Fensterkontext, serialisiert Änderungen, erkennt veraltete Revisionen und erhält bei Fehlern den letzten gültigen Stand. Versioniertes Schema, stabile IDs, keine Zuordnung über Titel.

### Q03 · Todo und Unter-Todo

Nichtleerer Titel bis 300 Zeichen, Beschreibung, eine optionale Kategorie, eine optionale Gruppe, mehrere bereinigte eindeutige Tags, Kontextpfade, Fokus, Reihenfolge, Erledigung, Zeitraum, optionale Uhrzeit und Dauer sowie persönliche Spaltenwahl. Genau eine Ebene Unter-Todos. Jeder Schritt kann unabhängig geplant, fokussiert, im Kanban verschoben und in einem eigenen Chat bearbeitet werden. Haupt-Todo bleibt erkennbar. Änderung seiner Planung verschiebt keine Schritte.

### Q04 · Änderungen und Abschluss

Fokus ist eine persönliche Hervorhebung. Ein neu fokussierter Schritt rückt nach oben, danach bleibt manuelles Sortieren möglich. Abhaken des Haupt-Todos erledigt nur offene Schritte ohne Zeitraum und ohne aktive Arbeitsspalte mit. Eigene Termine und Arbeitsspalten schützen offene Schritte. Der letzte Schritt schließt das Haupt-Todo nie. Löschen umfasst seine Schritte, nennt den Umfang und ist rückgängig zu machen. Rücknahme restauriert nur die betroffenen Änderungen, ohne zwischenzeitliche Bearbeitungen zu überschreiben.

### Q05 · Einstieg und Navigation

Unter Work eine Zeile „Todos“ mit neutraler Zahl offener Haupt-Todos und Plus. Reiter in der Reihenfolge Kanban, Tag, Woche, Monat, Kalender, Alle Todos. Kanban ist Standard und primäres Arbeitsmittel. Konfigurierte Startansicht beim regulären Einstieg, explizite Ziele haben Vorrang. Datum beim Wechsel beibehalten, vor/zurück und Heute anbieten. In jeder Ansicht „Einstellungen“ und „Neues Todo“.

### Q06 · Erfassung

Ansichts-Plus, Kopfaktion, App-Suche, Cmd bzw. Strg+Umschalt+J und Kontextmenüs von Ticket, Feature, Epic öffnen dieselbe Schnellerfassung. Vorbelegung nach konkreter Aktion, sonst aktuellem Kontext. Verknüpfung änderbar. Zeit, Dauer, Fokus und im Board Zielspalte vor Speichern wählbar. Optional danach Details öffnen. Abbruch schreibt nichts. Alt+J ist ausschließlich eine Browserhilfe des Prototyps.

### Q07 · Details und Entwurf

Immer sichtbar und in dieser Reihenfolge Titel, Beschreibung, Kontext. Danach einzeln aufklappbar Planung, Organisation, Unter-Todos und Verknüpfung mit aktueller Kurzfassung. Unter-Todos ohne weitere Kinder oder eigene Workflow-Verknüpfung. Öffnen eines Schritts aus dem Hauptformular hält dessen Eingaben und Scrollposition. „Übernehmen“ aktualisiert nur den übergeordneten Entwurf. Direkt geöffnete Schritte haben „Speichern“. Abbrechen verwirft den Formularentwurf einschließlich übernommener Schritte, gesendete Nachrichten bleiben erhalten.

### Q08 · Dateikontext

Mehrere eindeutige projektrelative Dateiverweise pro Todo und Schritt. Projektdateien über den vorhandenen Dateizugang im aktiven Checkout nach Name und Pfad suchen. Auswahl bei Suchwechsel erhalten, erst übernehmen, dann mit Todo speichern. Entfernen löscht nur den Verweis. Fehlende oder unzugängliche Ziele als Wort zeigen. Kein Traversieren aus der Umgebung, keine Dateiinhalte kopieren oder als Anhang senden.

### Q09 · Workflow-Bezug

Je Haupt-Todo höchstens ein Epic, Feature oder Ticket mit stabilem Zielschlüssel und zuletzt bekanntem Titel. Suchdialog, aktuell gewähltes Ziel, Typ, Titel, ggf. Ticketnummer. „Verknüpfung ändern …“ öffnet ausschließlich die Auswahl, „Verknüpfung lösen“ ändert den Entwurf. Archiviert, eingestellt und fehlt unterscheiden. Keine stillen Neuzuordnungen bei Umbenennung. Ticket-Details zeigen verknüpfte Todos und Erfassung. Neutrale Zahl am Feature-Board führt zur gefilterten Gesamtliste. Zusätzliche Zähler auf Ticket- und Epic-Karten waren Vergleichsvarianten im Prototyp.

### Q10 · Kanban

Vorgabe Geplant, In Arbeit, Wartet und Erledigt. Vorrat ist nur beim Planen sichtbar, „Keine Spalte“ blendet auch dort aus. Ein Termin ist davon unabhängig. Erledigt entspricht dem Häkchen, Verschieben aus Erledigt in eine Arbeitsspalte öffnet wieder. „Keine Spalte“ verändert die Erledigung nicht. Keine Änderung von Projekt-Tickets. Karten mit Titel, Kontext, Datum oder „Ohne Datum“, Fokus, Unter-Todo-Fortschritt und ggf. Elternbezug. Spaltenköpfe bleiben sichtbar. Je Spalte eigener Scrollbereich, horizontal scrollen und direkt zur Spalte springen.

### Q11 · Board-Bedienung

Neue Karte über Spalten-Plus direkt dort, sonst reguläre Standardspalte, beim Planen Vorrat. Verschieben und Sortieren per Ziehen sowie ohne Ziehen und per Tastatur. Sichtbare Zielbestätigung, Fokus am Ergebnis und Rückgängig. Planungsmodus öffnet beim Vorrat, erlaubt Mehrfachauswahl mit Dauer und Anzahl fehlender Schätzungen, gemeinsamer Zielspalte und Zeitraum behalten, heute, morgen, diese/nächste Woche oder dieser Monat. Filter erhalten die Auswahl. Anzahl ausgeblendeter Karten vor Übernahme zeigen und sämtliche ausgewählten Karten gemeinsam ändern und zurücknehmen.

### Q12 · Alle Todos und Suche

Eigene Todos anfangs offen, Tickets bei dir anfangs zu, beide unabhängig aufklappbar und gemerkt. Erledigte in eigenem Unterabschnitt. „Tickets bei dir“ sind lesende Verweise auf ready-for-human mit nächstem Schritt, Nummer, Feature und Titel. Textsuche durchsucht auch diese Tickets. Eigene Todos nach Verknüpfung einschließlich „Ohne Verknüpfung“, Gruppe, Kategorie oder Spalte gruppieren. Auswahlfilter für Kategorie, Gruppe, Tags gelten für eigene Todos. Haupt- und Unter-Todos mit Metadaten, Pfaden und Projektbezug durchsuchen. Suchtreffer auch in geschlossenen Abschnitten vorübergehend öffnen, Trefferzahlen in Relation zum Bestand, Zurücksetzen stellt die vorherige Sicht her. Kanban meldet auch ausschließlich im Vorrat gefundene Treffer.

### Q13 · Zeitmodell

Genau ein Planungszeitraum pro Eintrag oder ungeplant. Monat, Woche ab Montag und Tag sind lokale Kalenderwerte ohne UTC-Verschiebung. Konkretisieren ersetzt den Zeitraum, Übersichten zeigen die enthaltene Arbeit einmal. Eine Woche gehört in Monats- und Jahreszählungen zum Montag. Jahreswechsel nach ISO-Wochen. Kein Fälligkeitstermin, keine Erinnerung, kein automatisches Übertragen. Uhrzeit nur am Tag. Dauer optional in Fünf-Minuten-Schritten, 5 bis 1440 Minuten. Start ohne Dauer nutzt den eingestellten Standard. Kein Block über Mitternacht. Überschneidungen zulassen und kennzeichnen, beide Dauern zählen, fehlende Schätzungen separat ausweisen.

### Q14 · Einplanen

Vorschläge aus übergeordneten Zeiträumen, früheren offenen Plänen und ungeplanten Todos mit Quelle und Elternbezug, pro Bereich keine doppelten Einträge. Nutzer übernimmt bewusst per Aktion, Dialog oder Ziehen. Keine Fristwarnung. Nebeneinander angeordnete Bereiche scrollen getrennt, auf schmalen Fenstern hat das Panel eine eigene begrenzte Höhe. Beim Verschieben Titel, Ziel, „Anzeigen“ und „Rückgängig“ anbieten.

### Q15 · Tag

Zwischen Fokus und Uhrzeit umschalten. Im Fokus und Weitere Todos bzw. Zeitplan und Ohne Uhrzeit, Erledigt sowie Vorschlagsgruppen einzeln einklappbar. Merken je Gruppierung. Rechts im Kopf bleiben Balken und Erledigtzahl der eingeplanten Einträge auch bei Abschluss sichtbar. Eigener Tag eines Unter-Todos zählt genau einmal. Erledigt zeigt Tagesfortschritt, Vorschläge die offene Anzahl. Budget gegen geplante offene Dauer, verbleibende Zeit oder Überschreitung anzeigen.

### Q16 · Woche

Liste und Kalender für dieselben sieben Tage. Liste mit fester Zeitspalte, erst Termine chronologisch, dann Einträge ohne Uhrzeit. Kontext unter dem Titel. Fortschritt klappt Schritte ohne eigenen Zeitraum auf. „Ohne Tag“ unter Einplanen mit „Tag wählen“, weitere Vorschläge über „Zur Woche“. Wochenkopf, heutiger Tag und Panel erreichbar halten, Heute springt zur Tagesgruppe. Kalender mit Tagen, Uhrzeitraster, ohne Tag, ohne Uhrzeit, Tageslast, Konflikten, kompakter und voller 24-Stunden-Ansicht. Freie halbe Stunde erzeugt einen Entwurf, Verschieben per Ziehen oder genauer Eingabe.

### Q17 · Monat und Jahr

Monatsraster Montag bis Sonntag mit Wochenzugang, Tagesdetails und eigenen Monatsvorhaben ohne Woche, bei knapper Breite Zahlen und vollständige Details auf Abruf. Kalender ist ein eigener Reiter mit zwölf Monaten, Kalenderwochen und markierten Tagen, Jahreswahl, Pfeilen und Heute. Monat, Woche oder Tag auswählen. Offene und bereits verteilte Todos im Zeitraum ansehen, neue anlegen, ungeplante übernehmen und zur passenden Detailansicht springen.

### Q18 · Persönliche Einstellungen

Gemeinsamer Dialog mit Entwurf, Speichern, Verwerfen nach Rückfrage bei Änderungen und Standardwerte ohne Daten- oder Spaltenverlust. Werkseinstellungen Kanban, Fokus, Wochenkalender, Gruppierung nach Verknüpfung, Tickets bei dir verfügbar. Tagesbudget 6 Stunden (1 bis 12), Zeitblöcke 30 Minuten (15, 30, 45, 60, 90, 120), Kalender 08–18 Uhr, Bereich automatisch für vorhandene Termine erweitern. Standardspalte Geplant. Kartendetails Projektbezug und Metadaten an. Vier Detailabschnitte zunächst zu. Standardprofil und Weitergabe relativer Dateipfade einstellbar. Werte nach Neustart je Umgebung erhalten.

### Q19 · Spaltenverwaltung

Persönliche Arbeitsspalten hinzufügen, umbenennen und umordnen. IDs und Zuordnungen bleiben stabil. Nur leere eigene Spalten entfernen. Beim Entfernen der Standardspalte auf Geplant zurückfallen. Leere, reservierte und doppelte Namen verhindern. Keine Änderung an workflow.json. Standardspalte darf auch Vorrat oder Keine Spalte sein.

### Q20 · Asynchroner Inbox-Chat

Rechts in Haupt- und Unter-Todo direkt schreibbereit, ohne Überschrift „KI-Assistent“ und Erklärung. Eine stabile Inbox-Unterhaltung je Todo-ID, unabhängig von Titel und übergeordnetem Todo. Vor erstem Versand Wechsel zur Inbox als Entwurf möglich. Dort und im Todo identische Nachrichten, Empfänger und Lesestände. Ungesendete Eingaben und Formulardaten beim Wechsel bewahren. Bereits gesendete Nachrichten sind unabhängig vom Speichern des Todos. Die bestehende Inbox übernimmt Zustellung, Rechte, Warteschlange und Fortsetzung. Keine zweite Session-Verwaltung oder parallele Schreiber.

### Q21 · Agenten und Versand

Wenn der Task-Assistent fehlt, Einrichtung über die Inbox mit Leserechten anbieten. Nur auf ausdrückliche Nutzeraktion anlegen. Nur zulässige echte Profile anzeigen, Standard nur für neue Chats. Ein Profil allein oder mehrere über Plus bzw. @ wählen. Empfänger je Chat behalten und vor Versand mit Anzahl kenntlich machen. Enter sendet, Umschalt+Enter fügt einen Umbruch ein. Vorschläge „Nächste Schritte“ und „Zeitplan“ setzen nur bei leerer Eingabe einen bearbeitbaren Entwurf ein. Manuelle Aktivierung respektieren. Absender, Zustellung und ungelesene Antworten anzeigen. Antworttext erst auf Aktion in die Beschreibung übernehmen.

### Q22 · Kontextfreigabe

Entscheidung vom 15.12.2026 für die echte Inbox. Beim Senden die Nachricht mit Titel, Beschreibung, offenen Schritten, Plan und Verknüpfung des gewählten Todos aus dem aktuellen Entwurf übergeben. Relative Kontextpfade nur bei aktivierter Einstellung (Vorgabe an). Keine Dateiinhalte, absoluten Pfade oder fremden Todos. Die Auswahl der Empfänger und der Kontext werden für genau diese Nachricht festgehalten. Kein automatischer Versand beim Öffnen, Speichern, Wechseln oder Tippen. Ohne Freigabe der Inbox bleibt das lokale Todo nutzbar.

### Q23 · Löschen mit Unterhaltung

Vor dem Löschen eines Todos mit gesendeten Nachrichten zusätzlich fragen, ob der zugehörige Chat archiviert werden soll. Bei mitgelöschten Schritten alle betroffenen Chats benennen. Abbrechen, Todo löschen und Chat behalten oder Todo löschen und Chat archivieren. Nie Nachrichten löschen oder laufende Arbeit unterbrechen. Archivierungsfehler sichtbar machen, keinen Erfolg vortäuschen. Lokale Rücknahme stellt die Zuordnung zur unveränderten Chat-ID her, der Archivstatus bleibt eine Inbox-Entscheidung.

### Q24 · Umsetzungsregeln

Bestehende Minimap-Schichten, Ergebnisgründe, Valibot, Kataloge und Komponenten wiederverwenden. Der abgenommene Prototyp ist eine Bedienreferenz, kein Produktionsmodul. Bedienung mit Tastatur, sichtbarer Fokus, keine ungewollte Änderung bei Abbruch. Automatisierte Fälle mit isoliertem Profil, temporären Ordnern, Fakes und festem Datum, nie echte Nutzersessions oder Anbieter. Nur eigene Abnahmekriterien abhaken und nach den Projektprüfungen in Verify übergeben.

## Grenzen zwischen den Arbeitsschritten

- **02–06** liefern Modell, Befehle, Speicher und Fensterzugriff. 02 legt IDs und Hierarchie an, 03 ergänzt Zeitregeln, 04 Spalten und Rücknahme. Gemeinsame Kalenderfunktionen erhalten das Bezugsdatum als Eingabe. Vorgaben aus Q18 gelten bereits vor der Einstellungsoberfläche. 05 speichert unter `userData/todos.json`. Die Ermittlung des Hauptordners darf keine eingerichtete Inbox voraussetzen.
- **07–12** bauen den Einstieg, einen schlichten Kartenbestand mit Titelaktion, Detailentwurf und Schnellerfassung. 09 prüft beide Öffnungsarten eines Schritts direkt an der Detailkomponente. 11 liefert die Zielsuche mit einem Ergebnis für den Aufrufer. Erst 17 verbindet sie mit dem Zeilenmenü. Die Schritte brauchen keine noch ausstehenden Reiter.
- **13–19** bauen die Bedienung auf diesen Einstiegen auf. 13 braucht die Spaltenvorbelegung aus 12. 15 stellt die Vorratsspalte aus der Suche erreichbar dar. 16 ergänzt die Stapelbedienung. 17 stellt den Featurefilter und die Zeilenaktionen bereit, 18 die Textsuche und Facetten, 19 den Einsprung aus dem Projekt-Board.
- **20–25** verwenden die Karten aus 13, die Zeilen aus 17 und die Schnellerfassung aus 12. 20 liefert das Planungsziel als Zeitraum und Todo-ID sowie die wiederverwendbaren Aktionen. Die Reiter registrieren in 21–25 ihre jeweiligen Ziele. „Anzeigen“ bringt die betroffene Zeile in den sichtbaren Bereich und setzt den Fokus. Vor Integration eines Zielreiters wird die Ausgabe am Komponentenrand getestet.
- **26–28** vervollständigen Einstellungen und integrierte Prüfungen für den lokalen Umfang. Jede Oberfläche benötigt ihre Tests bereits im jeweiligen Ticket. 28 testet das Zusammenspiel ohne eingerichtete Inbox.
- **29–35** integrieren die Inbox. 29 liefert Profile und Empfängerauswahl, 30 Zuordnung und Wiederanlauf mit einer kontrollierten Testgegenstelle. 31 prüft den Versand am Inbox-Vertrag ohne Detailkomponente. 32 bindet ihn an das Todo, 33 verbindet die Navigation, 34 ergänzt den gemeinsamen Löschweg. 35 prüft den vollständigen Ablauf mit der verwalteten Ersatzausführung aus `agent-inbox/32`. Der Nutzer entscheidet über eine Archivierung ausschließlich beim späteren Gebrauch der Funktion.

## Baufolge und Prüfung

Die Nummern ordnen abholbare Tickets innerhalb von Todos. Maßgeblich ist jeweils **Blocked by** im Ticket. Die Inbox-Funktionen 29–35 bauen auf dem bestehenden [Inbox-Vertrag](../../agent-inbox/specs/inbox-v2-vertrag.md) auf. Ein externer Blocker in Verify bleibt offen, bis die geprüfte Fassung im Hauptordner als erledigt gilt. Die Planung bis einschließlich 28 ist davon unabhängig.

| Ticket | Ergebnis | Direkte Blocker |
|---|---|---|
| [02](../issues/02-todo-modell.md) | Private Todos und Hierarchie modellieren | 01 |
| [03](../issues/03-zeitmodell.md) | Lokale Planungszeiträume und Zeitblöcke | 02 |
| [04](../issues/04-board-regeln.md) | Persönliche Spalten und Abschlussregeln | 03 |
| [05](../issues/05-lokale-ablage.md) | Private Ablage je Hauptordner | 04 |
| [06](../issues/06-ipc-und-store.md) | Fensterübergreifenden Todo-Zugriff anbinden | 05 |
| [07](../issues/07-einstieg.md) | Todos im Reiter Work öffnen und anlegen | 06 |
| [08](../issues/08-detailformular.md) | Todo-Details als Entwurf bearbeiten | 07 |
| [09](../issues/09-unter-todos.md) | Unter-Todos mit eigenen Details priorisieren | 08 |
| [10](../issues/10-dateikontext.md) | Projektdateien als Kontext referenzieren | 09 |
| [11](../issues/11-verknuepfung.md) | Epic, Feature oder Ticket auswählen | 08 |
| [12](../issues/12-schnellerfassung.md) | Schnellerfassung aus Suche und Projektkontext | 11 |
| [13](../issues/13-kanban.md) | Kanban als primäre Arbeitsansicht ausbauen | 09, 12 |
| [14](../issues/14-karten-bewegen.md) | Karten verschieben und Änderungen zurücknehmen | 13 |
| [15](../issues/15-board-suche.md) | Board durchsuchen und Vorrat finden | 10, 13 |
| [16](../issues/16-planungsmodus.md) | Kanban aus dem Vorrat befüllen | 14, 15 |
| [17](../issues/17-alle-todos.md) | Eigene Todos und wartende Tickets gruppieren | 09, 11 |
| [18](../issues/18-suche-alle.md) | Suchtreffer über beide Bereiche sichtbar machen | 15, 17 |
| [19](../issues/19-workflow-sicht.md) | Persönliche Todos im Workflow anzeigen | 12, 17 |
| [20](../issues/20-planen.md) | Zeitraum ändern und Vorschläge einplanen | 13, 17 |
| [21](../issues/21-tag.md) | Tagesplan mit Fokus, Zeitbudget und Fortschritt | 20 |
| [22](../issues/22-wochenliste.md) | Woche als chronologische Liste planen | 21 |
| [23](../issues/23-wochenkalender.md) | Zeitblöcke im Wochenkalender verteilen | 22 |
| [24](../issues/24-monat.md) | Monatsplanung mit offenem Zeitraum | 22 |
| [25](../issues/25-jahreskalender.md) | Eigenen Kalender für langfristige Planung anbieten | 23, 24 |
| [26](../issues/26-einstellungen.md) | Persönliche Ansichten und Planung konfigurieren | 18, 25 |
| [27](../issues/27-kanban-einstellungen.md) | Persönliche Spalten und Kartendetails konfigurieren | 16, 26 |
| [28](../issues/28-planung-e2e.md) | Persönliche Planung durchgängig prüfen | 19, 27 |
| [29](../issues/29-inbox-profile.md) | Task-Assistent und Empfänger aus der Inbox wählen | 26, agent-inbox/34 |
| [30](../issues/30-inbox-bindung.md) | Todo und Inbox-Unterhaltung stabil zuordnen | 09, agent-inbox/28 |
| [31](../issues/31-inbox-versand.md) | Freigegebenen Kontext asynchron senden | 10, 11, 29, 30, agent-inbox/30 |
| [32](../issues/32-chat-im-detail.md) | Inbox-Chat in die Detailansicht einbetten | 31, agent-inbox/36 |
| [33](../issues/33-inbox-navigation.md) | Chats zwischen Inbox und Todo fortsetzen | 32, agent-inbox/35 |
| [34](../issues/34-chat-archivierung.md) | Beim Löschen über Chatarchivierung entscheiden | 33 |
| [35](../issues/35-inbox-e2e.md) | Asynchrone Todo-Chats durchgängig prüfen | 28, 34, agent-inbox/32 |

Jedes Ticket enthält seine eigenen automatisierbaren Kriterien. Bei UI-Arbeit sind die Hash-Ziele relativ zum [Clickdummy](../prototype/todos/clickdummy.html). Layout und Zustandswechsel in der echten App nur mit isolierten Daten prüfen. Die Bewertung des persönlichen Eindrucks erfolgt erst in der Review. Verbindlich bleiben AGENTS.md und [Tracker](../../../docs/agents/issue-tracker.md), insbesondere die Prüfungen vor dem Abhaken. Ein Orchestrator schließt sein Implementierungsticket nicht selbst.
