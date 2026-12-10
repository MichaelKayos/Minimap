# Worktrees ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser. Farben, Knöpfe, Kacheln, Seitenleiste, Baum, Kontextmenü, Dialoge und der Aufbau sind aus der App kopiert (`App.vue`, `NewSessionCard.vue`, `SessionTile.vue`, `SidePanel.vue`, `SidebarViews.vue`, `SessionTree*.vue`, `ContextMenu.vue`, `NewSessionDialog.vue`, `StartSteps.vue`, `SessionHeader.vue`, `BoardCard.vue`, `BoardHint.vue`, `BoardColumns.vue`), zum Teil über den Clickdummy der Shell (`.scratch/terminal/prototype/shell/`). Grundlage sind die Entscheidungen Q1–Q25 in [`../../spec.md`](../../spec.md) und Ticket 02.

Features und Tickets stammen aus diesem Repo (Stand 10. Dezember 2026). Worktrees, Sessions und Ausgaben sind erfunden. Nichts wird gespeichert.

## Zum Durchklicken

1. **Karte „Neue Session“:** Der Schalter „Worktree“ steht neben „Mit Optionen“ und „Vorlage wählen …“. Ist er an, startet „Neue Session“ in einem neuen Worktree `session-<kurz>`. „Mit Optionen“ öffnet den Dialog, Alt+Klick auf „Neue Session“ ebenfalls.
2. **Dialog „Neue Session“:** Unter „Startordner“ steht das Feld **Worktree** mit den Einträgen „Keiner“, „Neuer Worktree“ und den vorhandenen Worktrees samt Zustand. Bei „Neuer Worktree“ erscheinen „Basis“ und „Branch“ mit dem Pfad. Sind im Hauptordner Änderungen ungespeichert, steht die Warnung darunter. Der Absatz für den Agenten hängt sichtbar am Auftrag und lässt sich dort bearbeiten (Q24).
3. **Board** (Seitenleiste › „Features“): Karte #04 steht in „Nachprüfen“, #15 ist neu im Worktree; beide tragen „im Worktree …“. Ein Klick auf eine Karte öffnet die Details mit „▶ Ticket bearbeiten“ und dem Schalter. Bei #04 ist sein Worktree vorausgewählt und trägt dessen Namen, bei den anderen Tickets folgt der Schalter der Voreinstellung. Auch „▶ Neue Session“ im Feature hat den Schalter.
4. **Zweite Session:** „▶ Ticket bearbeiten“ an #04 fragt nach, weil in `worktree-management-04` schon eine Session läuft: „Zur Session wechseln“, „Trotzdem hier starten“ oder „Neuen Worktree“.
5. **Aufbau:** Ein neuer Worktree zeigt „Worktree wird angelegt“, „Dateien werden kopiert“ und „Worktree wird vorbereitet“, danach die bekannten Schritte. „Ausgabe“ klappt die Ausgabe von `npm ci` auf. Mit „Vorbereitung scheitert“ in der Prototyp-Leiste scheitert der Schritt; dann gibt es „Abbrechen“ (der Worktree bleibt) oder „Trotzdem starten“.
6. **Kachel:** Der Name des Worktrees steht in der Zeile der Angaben direkt nach dem Status; Zustand und „Aufräumen“ stehen nicht auf der Kachel (Runde 2). Die Fußzeile zeigt wie in der App Herkunft, Subagents und Ticket. Die **Kopfzeile** der Session zeigt Worktree, Zustand und Branch.
7. **Reiter „Worktrees“:** Ein Klick auf einen Worktree öffnet rechts seine Ansicht: seine Sessions, Kopf mit Zustand, Besitzer und Branch, Aktionen und „Neue Session“ in diesem Worktree. Je Worktree stehen Zustand, Besitzer, Branch ← Basis und bis zu zwei Sessions (dringendste zuerst, dann „+n“, das die Ansicht öffnet). Neueste zuerst, die Reihenfolge springt nicht; zusammengeführte stehen unten unter „Zusammengeführt (n)“. Rechtsklick öffnet dasselbe Menü wie ⋯; ↑/↓, Pos1/Ende, Enter und Umschalt+F10 bedienen die Liste mit der Tastatur. Ganz oben steht der Hauptordner als schmale Zeile; ein Klick zeigt seine Sessions. Das Menü ⋯ bietet „Pfad kopieren“ und bei „fehlt“ „Eintrag entfernen …“, außerdem „Im Explorer öffnen“, „Im Terminal öffnen“, „Zusammenführen …“ (öffnet die Vorlage „Worktree zusammenführen“) und „Aufräumen“.
8. **Aufräumen:** Bei `terminal-35` ist es zusammengeführt und ohne laufende Session, also steht der Knopf im Reiter. Die Rückfrage nennt Ordner, Branch, die Sessions, die sich danach nicht mehr fortsetzen lassen, und die Dateien, die verloren gehen. Danach stehen die Sessions unter „2 beendet“ mit „Worktree entfernt“.
9. **Prototyp-Leiste:** Schalter für „Kein Git“, ungespeicherte Änderungen, „Vorbereitung scheitert“, „Voreinstellung: Worktree an“ und „Viele“. Sprungknöpfe und ein Protokoll der Git-Befehle, kopierten Dateien und Starts, die der Hauptprozess ausführen würde.

## Direkt in einen Zustand

- `#tab=worktrees`: Reiter „Worktrees“
- `#worktree=main`: Ansicht des Hauptordners
- `#dialog=prune`: Rückfrage „Eintrag entfernen?“ für `workflow-board-09` (fehlt)
- `#worktree=w1`: Worktree-Ansicht von `worktree-management-04` (`w2` zusammengeführt mit „Aufräumen“, `w5` fehlt)
- `#board=04`: Board mit den Details von #04
- `#dialog=new` / `#dialog=new-wt`: Dialog „Neue Session“ ohne bzw. mit neuem Worktree
- `#dialog=ticket&ticket=05` / `#dialog=ticket-wt`: Dialog an Ticket #05 bzw. #04 (sein Worktree vorausgewählt)
- `#dialog=busy`: Rückfrage bei einer zweiten Session
- `#dialog=cleanup`: Rückfrage beim Aufräumen von `terminal-35`
- `#dialog=merge`: Vorlagenauswahl „Worktree zusammenführen“
- `#build=hold`: Aufbau steht bei „Worktree wird vorbereitet“; `#build=failed&output`: gescheitert, mit Ausgabe
- `#nogit`: kein Git (Schalter und Feld „Kein Git“, Reiter leer)
- `#dirty`: ungespeicherte Änderungen im Hauptordner
- `#default`: Voreinstellung „Worktree an“
- `#stress`: 14 Worktrees, darunter sehr lange Namen
- `&panel`: öffnet die Prototyp-Leiste

Teile lassen sich verbinden, etwa `#dirty&dialog=new-wt&panel`.

## Nur angedeutet

Titelzeile, Explorer, Vorlagenauswahl, „Zusammenführen“ als Session, das Terminal einer Session, Spalten-Infos des Boards und der Dialog „Workflow konfigurieren“ (Voreinstellung und Ort je Ordner) sind nicht ausgebaut.

## Geprüft

Im Browser bei 1280 und 1030 px Breite durchgeklickt: Reiter, Menü, Aufräumen samt Baum danach, Board mit Details, Rückfrage bei einer zweiten Session, neuer Worktree mit gescheiterter Vorbereitung und „Trotzdem starten“, Dialog mit Warnung, „Kein Git“, „Viele“. Das Werkzeug `impeccable shot` lief nicht, weil es kein Chrome fand.
