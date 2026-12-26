# Todos ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser, ohne Build und ohne Netz. Der Nutzer hat den Prototyp am 15. Dezember 2026 abgenommen. Die [Spezifikation](../../spec.md) und [Ticket 01](../../issues/01-clickdummy-todos.md) halten die Entwicklung fest.

## Persönliche Einstellungen

Über „Einstellungen“ neben „Neues Todo“ gelangst du aus jedem Reiter in denselben Dialog. Die Schalter unten rechts unter „Prototyp“ bleiben den Testdaten vorbehalten.

1. [Ansichten](clickdummy.html#settings=views) · Startansicht, Darstellung von Tag und Woche, Gruppierung und Sichtbarkeit von „Tickets bei dir“ wählen. „Speichern“ übernimmt die Änderungen. Die Startansicht wird beim nächsten Aufruf der Todos verwendet. Ein direkter Ansichtslink hat Vorrang.
2. [Planung](clickdummy.html#settings=planning) · Tagesbudget, Dauer neuer Zeitblöcke und sichtbare Stunden im Wochenkalender festlegen. Bestehende Termine behalten ihre Zeiten.
3. [Kanban](clickdummy.html#settings=board) · Spalten benennen, hinzufügen, sortieren und die sichtbaren Kartendetails wählen. Neue eigene Spalten lassen sich entfernen, solange ihnen keine Todos zugeordnet sind. Die Standardspalte gilt für „Neues Todo“ im regulären Kanban. Das Plus einer Spalte setzt diese Spalte, der Planungsmodus verwendet den Vorrat.
4. [Details und Chat](clickdummy.html#settings=details) · Festlegen, welche Bereiche beim Öffnen ausgeklappt sind, welcher Agent neuen Chats zugeordnet wird und ob der simulierte Assistent Dateipfade erhält.

Die browserlokalen Einstellungen sind dem Beispielprojekt zugeordnet. „Standardwerte“ bereitet die Rückkehr zu den Vorgaben vor. Die Spalten bleiben erhalten. Erst „Speichern“ bzw. Strg+Enter oder Cmd+Enter übernimmt den Entwurf. Die Änderungen an einzelnen Todos und den simulierten Unterhaltungen bleiben wie bisher nur bis zum Neuladen erhalten.

## Startseite, Jahresplanung und Suche

1. [Kanban](clickdummy.html#view=kanban) ist der erste Reiter und die Startseite. Jede Spalte scrollt für sich. Bei Platzmangel horizontal scrollen oder mit „Zur Spalte …“ direkt springen. Der Pfeil unten rechts an der Karte öffnet die Spaltenauswahl.
2. [Planen](clickdummy.html#view=kanban&planning) · Zwei Karten markieren und eine davon über die Suche ausblenden. Die Zeile über dem Board zeigt die gesamte Auswahl und die ausgeblendete Anzahl. „Übernehmen“ verschiebt die gesamte Auswahl. „Rückgängig“ stellt Spalten und Termine gemeinsam wieder her.
3. [Kalender](clickdummy.html#view=calendar) · Über Pfeile oder Jahresauswahl das Jahr wechseln. Ein Klick auf Monatsname, Kalenderwoche oder Datum wählt den Zeitraum. Punkte markieren Wochen bzw. Tage mit offenen Todos. Neue Todos und der Bereich „Ungeplant“ verwenden die Auswahl. „Monat öffnen“, „Woche öffnen“ und „Tag öffnen“ führen zum entsprechenden Plan.
4. [Alle Todos](clickdummy.html#view=all) · „Tickets bei dir“ ist anfangs geschlossen, „Eigene Todos“ geöffnet. Die Textsuche durchsucht beide Bereiche. Die Auswahlfilter gelten für eigene Todos. Suchtreffer klappen bei Bedarf auf. „Zurücksetzen“ stellt die zuvor gewählten Abschnittszustände wieder her.
5. Bei nebeneinander angeordneten Spalten die Maus über „Einplanen“ halten und scrollen. Der Plan bleibt stehen. Auf schmalen Fenstern hat der untereinander angeordnete Bereich eine begrenzte Höhe.

## Projektdateien und Detailansicht

1. [Todo öffnen](clickdummy.html#detail=1). Direkt nach Titel und Beschreibung unter „Kontext“ mehrere Projektdateien auswählen. Die Suche versteht Dateinamen und projektbezogene Pfade. Leerzeichen trennen Suchbegriffe. Die Auswahl bleibt beim Wechsel der Suche erhalten.
2. „Übernehmen“ fügt die Verweise in den Entwurf ein. Das Kreuz entfernt nur den Verweis. „Speichern“ übernimmt das Todo, „Abbrechen“ verwirft den Entwurf. Unter-Todos haben eine eigene Dateiauswahl.
3. „Planung“, „Organisation“, „Unter-Todos“ und „Verknüpfung“ lassen sich einzeln öffnen. Die Zusammenfassung rechts zeigt den aktuellen Stand. Im Unter-Todo entfallen die beiden letzten Abschnitte.
4. Im simulierten Chat „Welche Dateien gehören zum Kontext?“ eingeben. Die Dateipfade stehen zur Verfügung. Die Inhalte der Dateien werden weder eingelesen noch übertragen.

Der Offline-Index enthält die Namen der im Projekt von Git erfassten Dateien zum Zeitpunkt der Erstellung. Zum Aktualisieren im Repository `node .scratch/todos/prototype/todos/tools/files.mjs` ausführen.

## Tagesabschnitte

Im [Tagesplan](clickdummy.html#view=day) die Überschrift anklicken oder mit Enter bzw. Leertaste auf- und zuklappen. Der Browser merkt sich die Auswahl für „Fokus“ und „Uhrzeit“ getrennt. Rechts bleiben Zähler und Balken sichtbar. Sie zählen die für diesen Tag eingeplanten Todos. Ein Unter-Todo zählt eigenständig, wenn es einen eigenen Tagesplan hat.

Der Abschnitt „Erledigt“ zeigt den Gesamtfortschritt des Tages. Unter „Einplanen“ zeigt die Zahl rechts die noch offenen Vorschläge der jeweiligen Gruppe.

## Iteration 6 ausprobieren

### Empfänger und Inbox

1. [Todo öffnen](clickdummy.html#detail=1) und im rechten Bereich auf den Empfängernamen klicken. Ein Klick auf einen Profilnamen wählt diesen Agenten allein. Das Plus nimmt weitere Agenten hinzu. Das Häkchen entfernt sie. Auch @ öffnet die Auswahl.
2. „Standard für neue Todo-Chats“ hier oder in der Inbox einstellen. Die Auswahl des laufenden Chats bleibt erhalten. Der Browser merkt sich den Standard lokal, bis die Prototypdaten zurückgesetzt werden.
3. „Nächste Schritte“ oder „Zeitplan“ setzt einen bearbeitbaren Entwurf ein. Erst Enter oder der Sendepfeil sendet. Eine Zahl am Pfeil zeigt mehrere Empfänger an. Der Tester ist wie im Inbox-Beispiel ein manuelles Profil. Seine Zustellung lässt sich starten oder überspringen.
4. „Inbox“ funktioniert auch vor dem ersten Versand. Zwischen den Ansichten wechseln, einen anderen Chat öffnen und zum ersten zurückkehren. Die Agenten bleiben für diese Unterhaltung ausgewählt. Die Antworten sind simuliert.

### Wochenliste

1. [Liste öffnen](clickdummy.html#view=week&layout=list). „Einplanen“ zeigt Aufgaben „Ohne Tag“ zuerst. Bei schmalem Fenster öffnet der Knopf im Wochenkopf den Bereich. „Tag wählen“ öffnet die Planung. „Zur Woche“ übernimmt einen Vorschlag ohne Tagesbindung.
2. Die Uhrzeit anklicken oder das Todo auf einen anderen Tag ziehen. Mit „Anzeigen“ zum verschobenen Todo springen. Die Startzeit bestimmt die Reihenfolge. Die Fortschrittszahl öffnet Unter-Todos ohne eigenen Zeitraum.
3. [Volle Woche](clickdummy.html#view=week&layout=list&stress) und [leere Woche](clickdummy.html#view=week&layout=list&empty) prüfen. „Heute“ springt in der Liste zur heutigen Tagesgruppe.

## Iteration 5 ausprobieren

Ein Durchlauf bleibt bis zum Neuladen oder Hash-Wechsel erhalten. Nach dem Einstieg die Navigation im Clickdummy nutzen.

1. [Unter-Todo öffnen](clickdummy.html#detail=3) · „Bekannte Probleme aufschreiben“ für diese Woche einplanen, „In Arbeit“ auswählen und speichern. Im Kalender den Schritt von „Ohne Tag“ auf eine Uhrzeit ziehen. Das Haupt-Todo behält seinen Termin. In „Kanban“ steht der Schritt als eigene Karte mit dem Namen des Haupt-Todos.
2. Den Schritt öffnen und rechts im KI-Assistenten eine Nachricht senden. Enter sendet, Umschalt+Enter fügt einen Zeilenumbruch ein. Die erste Nachricht legt genau einen Chat für diesen Schritt in der Inbox an. „In Inbox öffnen“ und „Zurück zum Entwurf“ wechseln zwischen den Ansichten.
3. Eine weitere Nachricht senden und das Formular abbrechen. Die Nachricht bleibt gesendet. Die simulierte Antwort trifft im Hintergrund ein. Über die Seitenleiste „Inbox“ öffnen, dort antworten und zum Unter-Todo wechseln. Das Haupt-Todo hat einen eigenen Verlauf.
4. Ein Haupt-Todo abhaken. Schritte mit eigenem Zeitraum oder eigener Arbeitsspalte bleiben offen. Ungeplante Schritte ohne Arbeitsspalte werden wie bisher mit abgehakt.

Die Inbox zeigt den Ausschnitt „Nachrichten“ für Todo-Chats. Die Simulation nutzt keine echte Inbox-Ablage und startet keine Agenten.

## Iteration 4 ausprobieren

1. [Todo mit Unter-Todos](clickdummy.html#detail=1) · Im Abschnitt „Verknüpfung“ öffnet „Verknüpfung ändern …“ die Suche. „Verknüpfung lösen“ entfernt das Ziel im Entwurf. Die Auswahl oder das Abbrechen der Suche führt zurück zum Formular. Erst „Speichern“ schreibt die Änderungen im Clickdummy.
2. Unter-Todos per Stern in den Fokus und nach oben setzen. Die Reihenfolge lässt sich unabhängig davon per Ziehen, Pfeilknöpfen oder Alt+↑/↓ ändern. Das Plus oder Enter ergänzt einen Schritt im Entwurf.
3. Den Titel eines Unter-Todos anklicken. „Übernehmen“ bringt die Änderungen zurück ins Hauptformular. „Abbrechen“ im Hauptformular verwirft auch die übernommenen Änderungen. Aus der Tagesliste oder per [Direkteinstieg](clickdummy.html#detail=3) lässt sich das Unter-Todo auch einzeln öffnen und speichern.

## Iteration 3 ausprobieren

Der Clickdummy läuft offline. Alle Änderungen und der Chatverlauf gelten bis zum Neuladen oder zum nächsten Hash-Link. Für einen zusammenhängenden Test über die Reiter wechseln.

1. [Kanban planen](clickdummy.html#view=kanban&planning) · Im Vorrat mehrere Todos markieren. „Diese Woche“ und eine Zielspalte wählen, dann „Übernehmen“. Alternativ den Zeitraum behalten. „Planung beenden“ blendet den Vorrat aus. Die Auswahl berücksichtigt nur sichtbare Treffer.
2. [Mein Kanban](clickdummy.html#view=kanban) · Spalten umbenennen oder ergänzen. Karten ziehen oder über die Spaltenauswahl verschieben. „Erledigt“ hakt das Todo ab. „Vorrat“ zeigt das Todo nur im Planungsmodus. „Keine Spalte“ blendet es auch dort aus. Planung und Erledigungsstatus bleiben erhalten. Über die Todo-Details lässt es sich wieder zuordnen. Das Plus einer Spalte legt direkt darin an.
3. [Wochenkalender](clickdummy.html#view=week) · Ein Todo von „Ohne Tag“ auf einen halbstündigen Platz ziehen. Einen freien Platz anklicken, um ein Todo mit Startzeit anzulegen. Für genauere Zeiten den Titel öffnen. Die kompakte Anzeige wächst mit den Zeitblöcken. „24 Stunden“ öffnet den ganzen Tag. Die [Wochenliste](clickdummy.html#view=week&layout=list) zeigt auch lange Titel und Unter-Todos.
4. [Tag](clickdummy.html#view=day) · Das tägliche Zeitbudget anpassen und zwischen Fokus und Uhrzeit wechseln. Ohne Schätzung bleibt die Dauer offen. Mit Startzeit gelten zunächst 30 Minuten. Überschneidungen sind erlaubt und werden angezeigt. Die Summe zählt beide Zeitblöcke.
5. [Todo-Details](clickdummy.html#detail=1) · Den Titel eines Todos oder Unter-Todos öffnen. Beschreibung, Gruppe, Kategorie, Tags, Kanban-Spalte, Zeitraum und Dauer ändern. Unter „Alle Todos“ nach Gruppe, Kategorie, Spalte oder Verknüpfung gruppieren. Dort und auf dem Board nach Tags filtern. Die Suche erfasst auch Beschreibung, Gruppe und Kategorie.
6. **KI-Assistent** · Die erste Nachricht startet einen simulierten Inbox-Chat. „Zeitplan“ teilt die Dauer beispielhaft auf offene Unter-Todos ohne eigenen Zeitraum auf. Den Vorschlag in die Beschreibung übernehmen und speichern. Dasselbe Todo wieder öffnen, um den Chat fortzusetzen. Die Antworten sind lokale Beispiele. Es gibt keinen Modellaufruf, keinen echten Prozess und keine Änderung an bestehenden Sessions.

## Von der Monatsplanung zum Tag

Die Datei startet mit Kanban und relativen Beispieldaten. Änderungen gelten bis zum Neuladen oder Wechsel des Hash-Links. Zum Wechseln der Ansicht innerhalb eines Durchlaufs die Reiter verwenden. [Recherche und Testfragen](../../research/persoenliche-planung.md)

1. Im **Monat** ein neues Todo speichern. Es erscheint unter „Noch ohne Woche“. Über die erste Kalenderspalte eine Woche öffnen.
2. Unter **Einplanen** beim neuen Todo auf Plus klicken. Es gehört jetzt zur Woche. Einen Wochentag anklicken und das Todo aus der Woche übernehmen. In schmalen Fenstern stehen die Vorschläge unter dem Plan.
3. Im **Tag** mit dem Stern priorisieren. In der Fokusansicht innerhalb derselben Gruppe mit Alt und Pfeil hoch oder runter sortieren. Auf die Datumsangabe klicken, um das Todo zu verschieben oder wieder auf „Ungeplant“ zu setzen.
4. Unter **Alle Todos** nach dem Titel suchen. Die Verknüpfung bleibt beim Umplanen erhalten. Strg+F bzw. Cmd+F öffnet diese Suche auch aus dem Plan.

Direkteinstiege sind [Tag](clickdummy.html#view=day), [Woche](clickdummy.html#view=week), [Monat](clickdummy.html#view=month), [Alle Todos](clickdummy.html#view=all), [leerer Monat](clickdummy.html#empty&view=month) und [volle Woche](clickdummy.html#stress&view=week). Der Link mit `page=todos` öffnet Kanban. `view=all` führt zur gruppierten Liste. Die Planung ergänzt das simulierte Schreibprotokoll um `plan` und `focus`. Wochen verwenden das lokale Montagsdatum, Monate den Monatsersten.

## Gestaltung

Das CSS der App steht wörtlich in der Datei, zwischen den Markern „App-CSS“: alle Module aus `src/renderer/src/styles/` und die Stile von `TitleBar.vue`, `SidePanel.vue`, `SidebarViews.vue`, `ContextMenu.vue`, `WorkflowView.vue`, `WorkflowBoard.vue`, `BoardHeading.vue`, `BoardSummary.vue`, `BoardActions.vue`, `BoardColumns.vue`, `BoardCard.vue`, `TicketDetails.vue`, `TicketFields.vue`, `TicketCriteria.vue`, `FeatureBacklogHeader.vue`, `FeatureFilters.vue`, `BacklogSection.vue`, `FeatureRow.vue`, `EpicStand.vue`, `EpicCard.vue`, `WorkflowDialog.vue`, `LinkTicketDialog.vue` und der Suche (`SearchDialog.vue`, `AppSearch.vue`, `SearchGroupHead.vue`, `SearchHitRow.vue`). Statt `[data-v-…]` bekommt jeder Selektor einer Komponente `:is(.v-<name>, .v-<name> *)`; die Wurzel der Komponente trägt `.v-<name>`. Neu geschrieben ist nur, was es noch nicht gibt: die persönliche Planung samt Kalender, Kanban und Detailansicht, die Zeilen der Todos, die Gruppenköpfe, „Tickets bei dir“, die Zahl im Board-Kopf und an der Karte, der Chip „Verknüpft mit“ und die Prototyp-Leiste. Der Rahmen der Umgebung und der Session-Baum sind vereinfacht.

## Was echt ist und was erfunden

Echt (Stand 14. Dezember 2026): die Epics aus `.minimap/workflow.json`, die Bereiche mit ihren Epics und Ticketzahlen aus `.scratch/`, die Spalten und die Status-Zuordnung, die Titel der gezeigten Tickets und die zehn Tickets unter „Tickets bei dir“ (Status `ready-for-human`) mit dem Schritt, der in ihrer Status-Zeile nach dem Gedankenstrich steht, wörtlich. Das Board zeigt pro Feature nur eine Auswahl der Tickets.

Erfunden: alle eigenen Todos, die Sessions in der Seitenleiste, „Kosten und Analytics“ als eingestellt, Ticket `workflow-board/22` als archiviert und Ticket `suche/11` „Suche merkt sich den letzten Reiter“, das fehlt (nur der letzte Titel ist bekannt). Der Browser merkt sich eingeklappte Abschnitte und das Standardprofil. Todos und Nachrichten bleiben im Arbeitsspeicher.

## Zum Durchklicken

1. **Seite „Todos“:** Ansichtszeile „Todos“ im Reiter „Work“ mit der Zahl der offenen Todos und einem Plus. Unter „Alle Todos“ oben „Tickets bei dir“ (nur lesend, ein Klick öffnet die Ticket-Details), darunter „Eigene Todos“, gruppiert nach Epic, Feature und Ticket, dann „Ohne Verknüpfung“, unten eingeklappt „n erledigt“. Gebrochene Verknüpfungen tragen ein Wort: eingestellt, archiviert, fehlt.
2. **Abhaken:** „Release-Notiz für 0.3 schreiben“ abhaken hakt die offenen Unter-Todos mit ab; der Hinweis oben bietet „Rückgängig“. Das letzte Unter-Todo von „Mac-Build selbst anklicken“ abhaken lässt das Eltern-Todo offen.
3. **Bearbeiten und Ordnen:** Ein Klick auf den Titel öffnet die Details. Für die kurze Titeländerung F2 auf dem Kästchen; Enter speichert, Esc verwirft. Alt+↑ und Alt+↓ verschieben das Todo mit dem Fokus innerhalb seiner Gruppe, Ziehen am Anfasser auch. ⋯ oder Rechtsklick: Bearbeiten, Unter-Todo hinzufügen, Verknüpfen …, Verknüpfung ändern …, Verknüpfung lösen, Nach oben, Nach unten, Löschen (mit „Rückgängig“).
4. **Verknüpfen:** Dialog mit Suchfeld im Fokus, fester Höhe, Gruppen Epics, Features, Tickets; ↑/↓ und Enter wählen, das aktuelle Ziel ist markiert und vorausgewählt.
5. **Schnellerfassung „Neues Todo“:** Strg+Umschalt+J (Cmd unter macOS). Chrome fängt Strg+Umschalt+J ab, im Dummy geht deshalb auch Alt+J. Außerdem: Strg+K und „Neues Todo …“ unter „Aktionen“, das Plus der Ansichtszeile, „Neues Todo“ im Kopf der Seite und „Neues Todo …“ im Kontextmenü (⋯ oder Rechtsklick) an Ticket-Karte, Feature-Zeile und Epic-Karte. Die Verknüpfung ist aus dem Kontext vorbelegt (offenes Ticket, sonst Board, sonst Filter der Seite), lässt sich entfernen und ändern. Enter speichert.
6. **Board und Ticket:** Im Board von „Sessions“ steht im Kopf neutral „3 Todos“; ein Klick öffnet die Seite „Todos“, gefiltert auf das Feature. Die Ticket-Details haben nach den Abnahmekriterien den Abschnitt „Todos“ mit Feld „Neues Todo“.
7. **Feature Backlog:** Die Epic-Karte zeigt standardmäßig nichts zu Todos.

## Leiste „Prototyp“

Der gestrichelte Knopf rechts unten öffnet sie. Sie zeigt, was in `userData/todos.json` unter dem Schlüssel des Hauptordners (`C:/Projects/Minimap`) geschrieben würde, als Zeilen `- alt` / `+ neu` je Aktion; im Worktree-Fenster bleibt der Schlüssel der Hauptordner. Schalter:

- **Tickets bei dir (EXP-02):** den Abschnitt an- und abschalten.
- **Zahl an der Karte:** „n Todos“ klein und neutral auf Ticket-Karten mit offenen Todos.
- **Todos an der Epic-Karte:** eine neutrale Zeile „n Todos“ zum Vergleich.
- **Stress:** 60 Todos, eine Gruppe (Ticket `sessions/42`) mit 15, lange Titel, viele erledigt.
- **Leer**, **Alles erledigt**, **Worktree-Fenster** (Branch in der Titelzeile, dieselbe Liste).
- **Zurücksetzen:** Daten, Protokoll und localStorage.

## Direkt in einen Zustand springen

`&panel` öffnet zusätzlich die Leiste, zum Beispiel `clickdummy.html#page=todos&panel`.

- Seite: `#page=todos`, `#page=todos&bei-dir=off`, `#page=todos&filter=feature:sessions`, `#page=todos&done=open`
- Zeile: `#page=todos&menu=6` (⋯-Menü), `#page=todos&edit=9` (Bearbeiten), `#page=todos&notice=undo` (Hinweis mit „Rückgängig“)
- Board: `#page=board&feature=sessions`, `#page=board&feature=sessions&card-count`, `#page=board&feature=sessions&cardmenu=sessions/42`
- Ticket: `#ticket=sessions/42`, `#ticket=sessions/42&card-count`
- Feature Backlog: `#page=features`, `#page=features&epic-todos`, `#page=features&ctxmenu=epic:early-access-release`
- Schnellerfassung: `#dialog=new`, `#dialog=new&context=ticket:sessions/42`, `#ticket=sessions/42&dialog=new`, `#page=features&dialog=new&context=epic:early-access-release`
- Verknüpfen: `#dialog=link&todo=9` (Verknüpfung ändern, aktuelles Ziel markiert), `#dialog=link&todo=14` (ohne Verknüpfung)
- App-Suche: `#search`, `#search=neues`
- Daten: `#stress`, `#empty`, `#alldone`, `#worktree` (kombinierbar, etwa `#stress&page=board&feature=sessions&card-count`)
