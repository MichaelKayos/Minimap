# Shell („Neues Terminal“) ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser. Farben, Knöpfe, Kacheln, Seitenleiste, Baum, Kontextmenü und Dialoge sind aus der App kopiert (`App.vue`, `NewSessionCard.vue`, `SessionTile.vue`, `SidePanel.vue`, `SidebarViews.vue`, `SessionTree*.vue`, `ContextMenu.vue`, `shell/dialog.css`, `QuitQuestionDialog.vue`). Grundlage sind die Entscheidungen in [`../../specs/shell.md`](../../specs/shell.md) und die Tickets 28 bis 34.

Die Sessions und Tickets sind an dieses Repo angelehnt (Stand 9. Dezember 2026). Die Shells und ihre Ausgabe sind erfunden. Nichts wird gespeichert.

## Zum Durchklicken

1. **Karte „Neue Session“:** Rechts in der Zeile unter dem großen Knopf steht „Neues Terminal“. Ein Klick (oder `Strg+Umschalt+`` `) öffnet eine Shell im Vollbild, die Schreibmarke steht sofort in ihr.
2. **In der Shell:** `npm run dev` setzt den Titel auf „npm run dev“ (wie eine Titel-Sequenz), `Strg+C` hält an. `exit` schließt die Kachel (Code 0), `exit 1` lässt sie mit „beendet (Code 1)“, „Schließen“ und „Neu öffnen“ stehen. Außerdem gehen `git status`, `npm test` und `clear`.
3. **Raster:** Shells stehen in der Reihenfolge der Erstellung zwischen den Sessions. Sie haben einen Rahmen ohne Statusfarbe, das Terminal-Zeichen vor dem Titel, *offen* als Wort, den Startordner in Mono und darunter „Endet mit dem Fenster“. Die Zähler über dem Raster und „Alle Sessions“ zählen nur Sessions.
4. **Schließen:** Das × an einer offenen Shell fragt nach („… ist noch offen. Schließen?“). An einer beendeten schließt es ohne Rückfrage.
5. **Seitenleiste, Reiter „Sessions“:** Die Gruppe „Terminals“ steht ganz unten, nach „Ohne Ticket“. Die Zeilen tragen das Terminal-Zeichen statt eines Status-Punkts, eine beendete Shell zeigt „Code n“. Die Suche findet auch Shells.
6. **Reiter „Explorer“:** Rechtsklick auf einen Ordner zeigt „Terminal hier öffnen“.
7. **Prototyp-Leiste** (oben rechts): Hier lösen „Minimap beenden“, „Neu laden“ und „Fenster schließen / Ordner wechseln“ die Rückfragen aus. Schalter gibt es für „Claude Code nicht gefunden“ (die Karte ist aus, „Neues Terminal“ bleibt an), „Viele“ (12 Shells, 14 Sessions), das System (Windows `pwsh` / macOS `zsh`) und „Eine Session arbeitet noch“. Das Protokoll zeigt, was im Hauptprozess geschähe (PTY starten, Prozessbaum beenden).

## Direkt in einen Zustand

- `#ended`: zusätzlich eine beendete Shell (Code 1)
- `#empty`: keine Shells
- `#stress`: 12 Shells, 14 Sessions
- `#claude=off`: Claude Code nicht gefunden
- `#os=mac`: macOS mit `zsh`
- `#tab=explorer`, `#menu`: Explorer mit offenem Kontextmenü
- `#full=t3`: die Shell „npm run dev“ im Vollbild
- `#search=npm`: Suche im Baum
- `#dialog=close` / `quit` / `quit-shells` / `reload` / `window`: die Rückfragen
- `&panel`: öffnet die Prototyp-Leiste

Teile lassen sich verbinden, etwa `#ended&dialog=quit-shells&panel`.

## Nur angedeutet

Titelzeile, „Mit Optionen“, „Vorlage wählen …“, die Vollbild-Ansicht einer Session und der Explorer sind nicht ausgebaut. Das Terminalbild ist Text, kein xterm.
