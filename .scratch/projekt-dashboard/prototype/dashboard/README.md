# Dashboard im Ordnerfenster ausprobieren

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser, ohne Build und ohne Netz. Grundlage sind die Entscheidungen 1 bis 6 in [`../../spec.md`](../../spec.md) und der Reshape-Vorschlag im [Dossier](../../research/projekt-dashboard/dossier.md) (F-046 bis F-053).

## Woher was kommt

- **Aus der App kopiert:** Tokens (`styles/tokens.css`), Knöpfe (`styles/buttons.css`), Statusfarben (`sessions/status.css`), Seitenkopf (`styles/pages.css`), Ansichten der Seitenleiste (`SidebarViews.vue`), Zeile von `FeatureRow.vue` mit Balken und Zählern aus `EpicStand.vue`. Titelzeile, Seitenleiste, Raster „Alle Sessions“, Kacheln, Feld und Kopfzeile stammen aus dem [Felder-Clickdummy](../../../app-rahmen/prototype/felder/clickdummy.html), ohne Teilen, Ziehen und Raster-Popup. Jeder Block im `<style>` nennt seine Quelle.
- **Vereinfacht:** Board, Inbox, Workspace und Dateiansicht. Sie sind nur Sprungziele. Das Raster „Alle Sessions“ hat Zähler mit Filter, „Neue Session“ mit „Mit Optionen“ und „Vorlage wählen …“, Kacheln mit Umbenennen und Beenden (bei Hover), Herkunft, Subagents und Ticket. Es fehlen „Anordnung öffnen“, Archiv-Inhalt, Ziehen und das Kontextmenü.
- **Neu:** die Seite „Dashboard“ mit fünf Blöcken.
- **Echt (Stand 14.12.2026):** Bereichsnamen, Ticketnummern und -titel aus `.scratch/`, die Spalten aus `.minimap/workflow.json` (Prüfspalte „Verify“), Hashes und Betreffzeilen der Commits (aus `git log main`, auch im Datensatz „Viel“), die geänderten Dateien dieser Commits, die Worktrees `projekt-dashboard` und `app-rahmen-63-files-ohne-suche`.
- **Erfunden:** Status und Alter der Sessions, die Inbox-Fragen, die Uhrzeiten der Commits (alle nach dem Vergleichspunkt gelegt), die Zahlen je Spalte und die Spalte einzelner Tickets (worktree-management/22 liegt in Wahrheit in Verify, im Dummy in Build, weil eine Session daran läuft). Erfunden sind auch die Worktrees `worktree-management-22`, `terminal-66`, `terminal-70`, `technik-88`, `app-rahmen-54` und das Ticket `git/02`. Die Zahlen sind auf den Ordner aus EXP-01 verkleinert: 9 Sessions, 6 Features, 4 Tickets in der Prüfspalte, ein gespeicherter Besuch.
- **Gespeichert** wird nichts außer dem Zustand des Prototyps in `localStorage`. „Zurücksetzen“ löscht ihn.

## Zum Durchklicken

1. Beim Öffnen steht das **Dashboard**. In der Seitenleiste ist es der erste Eintrag über Workspace, Alle Sessions, Feature Backlog und Inbox. Die Blöcke stehen in fester Reihenfolge: Braucht dich, Zur Prüfung, Seit deinem Besuch, Läuft, Stand je Feature. Ab etwa 760 px Breite des Hauptbereichs stehen jeweils zwei Blöcke nebeneinander (Braucht dich neben Zur Prüfung, Läuft neben Stand je Feature). „Seit deinem Besuch“ läuft über die ganze Breite. Ein leerer Block fehlt ganz; sein Partner nimmt dann die ganze Breite.
2. **Jeder Eintrag springt:**
   - Session: in die Session im Vollbild.
   - Inbox-Frage: in die Inbox mit dem markierten Chat.
   - Ticket: ins Board seines Features, das Ticket ist markiert.
   - Feature: in sein Board.
   - Worktree: in den Reiter „Worktrees“.
   - Datei: in den Reiter „Dateien“ und die Datei.
   - Commit: nur ein Protokolleintrag (offene Frage).
3. **Jeder Block** hat rechts im Kopf den Weg in die besitzende Ansicht: „Alle Sessions“ öffnet das Raster mit dem passenden Zählerfilter, „Feature Backlog“ das Backlog. Ein gekappter Block zeigt „+n“: als eigene Zeile oder rechts im Kopf einer Gruppe. Der Kopf einer Gruppe springt selbst, etwa „App-Rahmen 6 +4“ ins Board von App-Rahmen.
4. **Seit deinem Besuch** nennt den Vergleichspunkt („gestern 18:40“). „Alles gesehen“ rückt ihn auf jetzt; danach fehlt der Block, und das Protokoll zeigt, was geschrieben würde.
5. **Zurück und Vor** in der Titelzeile (oder Alt+← und Alt+→) wechseln zwischen Dashboard, Raster, Session, Board, Inbox und Workspace.
6. Die **„Prototyp“-Leiste** oben rechts bietet den Datensatz, die Grenzfälle, die Sprungmarken, „Zurücksetzen“ und ein Protokoll dessen, was die App lesen und schreiben würde.

## Sprungmarken

Eine Sprungmarke gewinnt gegen den gemerkten Zustand. Mehrere lassen sich mit `&` verbinden, etwa `#last&unbekannt`. `&panel` öffnet die Prototyp-Leiste.

| Marke | Stand |
| --- | --- |
| [`#dashboard`](clickdummy.html#dashboard) | Ordner aus EXP-01 (Vorgabe) |
| [`#grid`](clickdummy.html#grid) | Raster „Alle Sessions“, Zurück führt zum Dashboard |
| [`#last`](clickdummy.html#last) | Viel: 14 Features, 9 Sessions brauchen dich, 2 Inbox-Fragen, 23 Tickets zur Prüfung, 60 Änderungen |
| [`#leer`](clickdummy.html#leer) | Nichts braucht dich: Block 1 fehlt, kein beruhigender Satz |
| [`#erstbesuch`](clickdummy.html#erstbesuch) | Kein Vergleichspunkt: „Seit deinem Besuch“ fehlt |
| [`#gesehen`](clickdummy.html#gesehen) | Nach „Alles gesehen“ |
| [`#unbekannt`](clickdummy.html#unbekannt) | Status seit 14 Min. unbekannt: „Braucht dich“ und „Läuft“ ohne Farbe, mit „Status unbekannt · seit 14 Min.“ (F-053). Zusammen mit `#leer` bleibt der Block stehen statt zu verschwinden. |
| [`#lang`](clickdummy.html#lang) | Sehr lange Namen (Session, Feature, Ticket, Pfad, Worktree) |
| [`#neu`](clickdummy.html#neu) | Leerer Ordner ohne Git und `.scratch/` (T7): nur „Neue Session“ und „Neues Feature …“ |

## Aufgaben aus EXP-01 und EXP-02

Die Aufgaben stehen in `research/projekt-dashboard/iterations/ITER-01/staging/ux.md` unter UX-F21. Für den Vergleich mit heute zählt man die Klicks auf [`#grid`](clickdummy.html#grid) als Ausgangspunkt.

- **T1 In die wartende Session springen:** [`#dashboard`](clickdummy.html#dashboard), dann ein Klick auf die erste Zeile unter „Braucht dich“. Das ist ein Klick, wie heute auf die Kachel im Raster.
- **T2 Alle Tickets finden, die auf Prüfung warten:** Block „Zur Prüfung“ mit Zahl und Gruppen je Feature, ohne Klick. Mit [`#last`](clickdummy.html#last) ausprobieren, wie die Kappung wirkt.
- **T3 Sagen, was seit gestern fertig wurde:** Block „Seit deinem Besuch“, Gruppen Sessions („jetzt frei“, „beendet“), Tickets (Spaltenwechsel) und Worktrees („zusammengeführt“). Getrennt messen: ob die Person es sagen kann und ob es ihren nächsten Schritt ändert.
- **T4 Die letzte Anordnung fortsetzen:** „Workspace fortsetzen · 2 Felder“ im Kopf oder „Workspace“ in der Seitenleiste, beides ein Klick.
- **T5 Startseite:** nicht abgedeckt; die Startseite folgt nach Entscheidung 6 in einer späteren Runde.
- **T6 T1 bis T3 nur mit der Tastatur:** Beim Öffnen liegt der Fokus auf der Überschrift „Dashboard“. Tab geht dann zu „Workspace fortsetzen“, zu „Alle Sessions“ und zur ersten wartenden Session. T1 braucht also 3 × Tab und Enter. Danach folgt der Fokus der Reihenfolge der Blöcke; jeder Eintrag ist ein Knopf. Alt+← führt zurück.
- **T7 Neuer leerer Ordner ohne Git und `.scratch/`:** [`#neu`](clickdummy.html#neu). Wirkt die Seite leer oder kaputt?
- **T8 Viele Sessions und Features:** [`#last`](clickdummy.html#last) bei 1280 × 900. „Braucht dich“ und „Zur Prüfung“ stehen auf der ersten Bildschirmseite.

## Annahmen und offene Fragen

- **Prüfspalte:** In diesem Repo heißt sie „Verify“ (`verify`), nicht „Nachprüfen“ wie in der Vorgabe des Glossars. Der Block heißt nach Entscheidung 3 trotzdem „Zur Prüfung“; „Verify“ steht nur in den Spaltenwechseln („Build → Verify“).
- **Echte Zahl in diesem Repo:** In der Prüfspalte liegen rund 390 Tickets, davon 141 in Technik. Ein echtes Dashboard zeigt hier einen dauerhaft vollen Block, der kaum noch etwas sagt. Offen ist, ob „Zur Prüfung“ nach Alter sortiert, nur die jüngsten zeigt oder das Problem im Board gelöst wird.
- **Platz in der Seitenleiste:** „Dashboard“ steht als erste Zeile über „Workspace“. Die Zeile hat keine Zahl und kein Plus.
- **Balken je Feature:** `FeatureRow.vue` zeigt den Stand mit dem Balken aus `EpicStand.vue`, nicht je Spalte (geschlossen grau, blockiert schraffiert, „n offen · n geschlossen“). Der Dummy übernimmt das unverändert. Ein Balken je Spalte wäre neu und bräuchte eine Entscheidung.
- **Ticket-Chip:** Die Zeilen im Dashboard tragen keinen Ticket-Chip, weil der Session-Titel in diesem Repo die Ticketnummer meist schon nennt („worktree-management/22: …“). Sonst stünde dieselbe Angabe zweimal in einer Zeile.
- **Inbox-Fragen** stehen unter „Braucht dich“ hinter den Sessions, wie die Seitenleiste sie zählt. Bei „Status unbekannt“ bleiben sie stehen, weil sie aus Dateien kommen und nicht aus `claude agents --json`.
- **„Seit deinem Besuch“ bei Sessions:** Der Block zeigt „jetzt frei“, „beendet“ und „gestartet“. Den Wechsel zu „braucht dich“ zeigt er nicht, denn das steht schon in Block 1. Die Wörter haben keine Farbe, weil der Block neutral bleiben soll.
- **Commits:** Minimap hat keine Git-Ansicht, ein Commit hat also kein Sprungziel. Im Dummy entsteht nur ein Protokolleintrag.
- **Ablage von `lastVisit`:** angenommen im Benutzerdatenordner je Ordnerpfad. Wann ein Besuch endet, sagt Entscheidung 5 (Fenster geschlossen oder länger im Hintergrund); den Schwellwert legt der Dummy nicht fest.
- **„Workspace fortsetzen · n Felder“** im Kopf des Dashboards ist neu (nach UX-F13: Fortsetzen bleibt ein Klick und ist per Tastatur früh erreichbar). Er macht dasselbe wie „Workspace“ in der Seitenleiste. Ob es beide Wege braucht, soll T4 zeigen.
- **Dieselbe Arbeit an mehreren Stellen:** Eine Umsetzung erscheint in „Seit deinem Besuch“ als Session („jetzt frei“), als Ticket („Build → Verify“), als Commit, als Datei und als zusammengeführter Worktree. Der Dummy wählt die Daten so, dass sich das kaum überschneidet; im echten Ordner überschneidet es sich immer. Offen ist, ob der Block nach Ticket bündelt oder ob Commits und Dateien erst nach EXP-06 kommen, wie der Reshape-Vorschlag sagt.
- **Uhrzeiten:** Der Dummy rechnet mit festem Jetzt (14.12.2026, 10:20), damit die echten Commits von gestern nach dem Vergleichspunkt liegen.

## Geprüft

- Skript: `node --check` vor jedem Screenshot.
- Screenshots mit `impeccable shot` bei 1280, 1030 und 700 px Breite für `#dashboard`, `#last`, `#leer` und `#grid`, dazu hohe Aufnahmen bis zum Seitenende (`#dashboard`, `#last`, `#lang`) und 1030 px für `#unbekannt`, `#neu`, `#gesehen`, `#erstbesuch` und `#leer&unbekannt`.
- Durchgeklickt hat ein Playwright-Skript, nicht ein Mensch, mit diesen Wegen:
  - T1 Session öffnen, Zurück und Vor
  - Ticket ins Board, „Alle Sessions“ mit Filter
  - Inbox-Frage, Workspace, Feature ins Board
  - Worktree in den Reiter mit Markierung und Fokus
  - „Alles gesehen“, auch nach dem Neuladen
  - die Tab-Reihenfolge ab der Überschrift
- Gemessen in `#last` bei 1280 × 900: Unterkante von „Braucht dich“ bei 398 px, von „Zur Prüfung“ bei 464 px.
- Die kleinste Schrift ist 12 px. Die Konsole meldet keine Fehler.
