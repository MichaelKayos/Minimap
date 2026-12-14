# Todos ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser, ohne Build und ohne Netz. Grundlage ist der Abschnitt „Entwurf der Informationsarchitektur“ in [`../../spec.md`](../../spec.md) und Ticket [01](../../issues/01-clickdummy-todos.md). Nichts davon ist entschieden; der Clickdummy prüft den Entwurf.

## Gestaltung

Das CSS der App steht wörtlich in der Datei, zwischen den Markern „App-CSS“: alle Module aus `src/renderer/src/styles/` und die Stile von `TitleBar.vue`, `SidePanel.vue`, `SidebarViews.vue`, `ContextMenu.vue`, `WorkflowView.vue`, `WorkflowBoard.vue`, `BoardHeading.vue`, `BoardSummary.vue`, `BoardActions.vue`, `BoardColumns.vue`, `BoardCard.vue`, `TicketDetails.vue`, `TicketFields.vue`, `TicketCriteria.vue`, `FeatureBacklogHeader.vue`, `FeatureFilters.vue`, `BacklogSection.vue`, `FeatureRow.vue`, `EpicStand.vue`, `EpicCard.vue`, `WorkflowDialog.vue`, `LinkTicketDialog.vue` und der Suche (`SearchDialog.vue`, `AppSearch.vue`, `SearchGroupHead.vue`, `SearchHitRow.vue`). Statt `[data-v-…]` bekommt jeder Selektor einer Komponente `:is(.v-<name>, .v-<name> *)`; die Wurzel der Komponente trägt `.v-<name>`. Neu geschrieben ist nur, was es noch nicht gibt: die Zeilen der Todos, die Gruppenköpfe, „Tickets bei dir“, die Zahl im Board-Kopf und an der Karte, der Chip „Verknüpft mit“ und die Prototyp-Leiste. Der Rahmen der Umgebung und der Session-Baum sind vereinfacht.

## Was echt ist und was erfunden

Echt (Stand 14. Dezember 2026): die Epics aus `.minimap/workflow.json`, die Bereiche mit ihren Epics und Ticketzahlen aus `.scratch/`, die Spalten und die Status-Zuordnung, die Titel der gezeigten Tickets und die zehn Tickets unter „Tickets bei dir“ (Status `ready-for-human`) mit dem Schritt, der in ihrer Status-Zeile nach dem Gedankenstrich steht, wörtlich. Das Board zeigt pro Feature nur eine Auswahl der Tickets.

Erfunden: alle eigenen Todos, die Sessions in der Seitenleiste, „Kosten und Analytics“ als eingestellt, Ticket `workflow-board/22` als archiviert und Ticket `suche/11` „Suche merkt sich den letzten Reiter“, das fehlt (nur der letzte Titel ist bekannt). Gespeichert wird nichts; nur eingeklappte Abschnitte merkt sich der Browser.

## Zum Durchklicken

1. **Seite „Todos“:** Ansichtszeile „Todos“ im Reiter „Work“ mit der Zahl der offenen Todos und einem Plus. Oben „Tickets bei dir“ (nur lesend, ein Klick öffnet die Ticket-Details), darunter „Eigene Todos“, gruppiert nach Epic, Feature und Ticket, dann „Ohne Verknüpfung“, unten eingeklappt „n erledigt“. Gebrochene Verknüpfungen tragen ein Wort: eingestellt, archiviert, fehlt.
2. **Abhaken:** „Release-Notiz für 0.3 schreiben“ abhaken hakt die offenen Unter-Todos mit ab; der Hinweis oben bietet „Rückgängig“. Das letzte Unter-Todo von „Mac-Build selbst anklicken“ abhaken lässt das Eltern-Todo offen.
3. **Bearbeiten und Ordnen:** Doppelklick auf einen Titel oder F2 auf dem Kästchen; Enter speichert, Esc verwirft. Alt+↑ und Alt+↓ verschieben das Todo mit dem Fokus innerhalb seiner Gruppe, Ziehen am Anfasser auch. ⋯ oder Rechtsklick: Bearbeiten, Unter-Todo hinzufügen, Verknüpfen …, Verknüpfung ändern …, Verknüpfung lösen, Nach oben, Nach unten, Löschen (mit „Rückgängig“).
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
