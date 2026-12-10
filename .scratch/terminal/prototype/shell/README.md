# Shell („Neues Terminal“) ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser. Farben, Knöpfe, Kacheln, Seitenleiste, Baum, Kontextmenü und Dialoge sind aus der App kopiert (`App.vue`, `NewSessionCard.vue`, `SessionTile.vue`, `SidePanel.vue`, `SidebarViews.vue`, `SessionTree*.vue`, `ContextMenu.vue`, `shell/dialog.css`, `QuitQuestionDialog.vue`). Grundlage sind die Entscheidungen in [`../../specs/shell.md`](../../specs/shell.md) und die Tickets 41 bis 47.

Die Sessions und Tickets sind an dieses Repo angelehnt (Stand 9. Dezember 2026). Die Shells und ihre Ausgabe sind erfunden. Nichts wird gespeichert.

## Zum Durchklicken

Seit Runde 3 folgt der Clickdummy den **Feldern** aus `app-rahmen/36` (Plan `.scratch/app-rahmen/specs/felder.md`, gebaut in den Tickets 37 bis 44 auf dem Zweig `worktree-triage-app-rahmen-36`). Kopfzeile, leeres Feld, „Anordnung öffnen“, „in der Anordnung“ und „im Feld“ sind von dort kopiert (`LayoutPane.vue`, `SessionHeader.vue`, `EmptyPane.vue`, `OverviewTop.vue`, `SessionTile.vue`, `SessionTreeRow.vue`). Vereinfacht: Die Felder liegen in einer Ebene, alle nebeneinander oder alle untereinander.

1. **Karte „Neue Session“:** „Neues Terminal“ (oder `Strg+Umschalt+`` `) öffnet eine Shell. Gibt es eine Anordnung, bekommt sie ein neues Feld rechts neben dem aktiven (ein leeres aktives Feld füllt sie), sonst steht sie im Vollbild. Dasselbe gilt für einen Klick auf eine Kachel, die in keinem Feld steht (Entscheidung 22). Die Schreibmarke steht sofort in ihr.
2. **Kopfzeile der Shell:** Terminal-Zeichen und Titel, darunter *offen* als Wort, `pwsh` und der Startordner. Rechts „Daneben“, Vergrößern (nur geteilt), ⋯ und ✕.
3. **✕ schließt die Shell**, solange sie offen ist mit Rückfrage, und mit ihr das Feld. An einer Session oder einem leeren Feld schließt ✕ nur das Feld. `Strg+Umschalt+W` tut dasselbe wie ✕.
4. **Leeres Feld** (⋯ › „Rechts teilen“, `Strg+Umschalt+D`/`U`): „Session wählen“, „Neue Session“, **„Neues Terminal“**, „Datei wählen“.
5. **In der Shell:** `npm run dev` setzt den Titel, `Strg+C` hält an. `exit` schließt Kachel und Feld (Code 0), `exit 1` lässt beide mit „beendet (Code 1)“ und „Neu öffnen“ stehen. Außerdem `git status`, `npm test`, `clear`.
6. **Zurück zum Raster** („Alle Sessions“): Die Anordnung wird geparkt. Oben steht „Anordnung öffnen · n Felder“ mit Miniatur. Kacheln in ihr tragen „in der Anordnung“, Zeilen im Baum „im Feld“, auch Shells. Ein Klick darauf macht ihr Feld aktiv.
7. **Seitenleiste, Reiter „Sessions“:** Die Gruppe „Terminals“ steht ganz unten. Shells tragen das Terminal-Zeichen, eine beendete zeigt „Code n“.
8. **Reiter „Explorer“:** Rechtsklick auf einen Ordner zeigt „Terminal hier öffnen“.
9. **Prototyp-Leiste:** löst die Rückfragen aus (Beenden, Neu laden, Fenster schließen) und hat Schalter für „Claude Code nicht gefunden“, „Viele“, das System und „Eine Session arbeitet noch“. Das Protokoll zeigt, was der Hauptprozess täte.

## Direkt in einen Zustand

- `#ended`: zusätzlich eine beendete Shell (Code 1)
- `#empty`: keine Shells
- `#stress`: 12 Shells, 14 Sessions
- `#claude=off`: Claude Code nicht gefunden
- `#os=mac`: macOS mit `zsh`
- `#tab=explorer`, `#menu`: Explorer mit offenem Kontextmenü
- `#full=t3`: die Shell „npm run dev“ im Vollbild
- `#split`: Shell und Session nebeneinander, die Shell aktiv
- `#stack`: Session, Shell und ein leeres Feld untereinander
- `#parked`: Raster mit geparkter Anordnung („Anordnung öffnen“)
- `#search=npm`: Suche im Baum
- `#dialog=close` / `quit` / `quit-shells` / `reload` / `window`: die Rückfragen
- `&panel`: öffnet die Prototyp-Leiste

Teile lassen sich verbinden, etwa `#ended&dialog=quit-shells&panel`.

## Nur angedeutet

Titelzeile, „Mit Optionen“, „Vorlage wählen …“, das Terminal einer Session, „Datei wählen“, Teiler, Ziehen an Randzonen und der Explorer sind nicht ausgebaut. Das Terminalbild ist Text, kein xterm.
