---
stage: build
---

# 05: Lokales Kostenbuch

**What to build:** Minimap hält die Summen je Session in einem lokalen Kostenbuch fest. Die Zahlen bleiben, wenn Claude Code alte Transkripte löscht, und die App muss beim Start nicht alles neu lesen.

**Type:** task

**Blocked by:** 02, 12

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Je Umgebung eine Datei im Benutzerdatenordner. Sie hält je Session die Summen aus 02 (je Provider, Modell, Effort, Art und Tag), Beginn und Ende, gemeldete Kosten (gesamt und je Modell), Laufzeit und Modellzeit, den Stand des Lesens (Datei, Größe, Position) die Kennzahlen aus 12 (mit den Pfaden der geänderten Dateien, nur lokal) und die zuletzt bekannten Tickets, Features und Epics.
- [ ] Schlüssel ist die Session-ID, nicht der Pfad. Ein Transkript gilt erst als gelöscht, wenn es in keinem Projektordner der Umgebung und ihrer Worktrees mehr liegt; dann bleiben seine Summen mit „Transkript gelöscht“. Ein Transkript, das wieder erscheint oder wächst, wird ab der gespeicherten Stelle weitergelesen. Claude Code löscht Transkript und `subagents/` gemeinsam nach `cleanupPeriodDays` (Vorgabe 30 Tage).
- [ ] Je Session stehen die gezählten `message.id`s oder die Herkunft einer Abzweigung im Kostenbuch, damit eine spätere Abzweigung ihre kopierten Antworten nicht noch einmal zählt. Gemeldete Kosten, die erst nach dem Lesen erscheinen, werden nachgetragen.
- [ ] Beim Öffnen des Ordners liest Minimap nur, was seit dem letzten Stand dazugekommen ist. Wie lange der erste volle Lauf über alle Transkripte dauert, ist gemessen und unter Comments vermerkt.
- [ ] Geschrieben wird atomar über den Port `AppData` (App-Datei in `APP_FILES`, versioniert wie alle App-Dateien). Eine kaputte Datei wird neu aufgebaut, soweit die Transkripte noch da sind, und es gibt einen Hinweis.
- [ ] Unit-Tests für Weiterlesen, gelöschte Transkripte und kaputte Dateien.

## Comments

- 2026-12-19: Gebaut in Welle 3 (implement-feature), Commits `06a716efd`, `f697540a3`, `7ee4c24c5`, `04720ecde` auf `worktree-kosten-felder`. Abweichung: eine Datei je Umgebung `cost-book-<sha256>.json` als Vorlage in `AppFile` (wie die Inbox-Dateien), nicht als fester Eintrag in `APP_FILES`. Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): Kriterien nach Ticket 01 angepasst. Korrektur: `architecture/25` ist der Schreiber für Dateien der Umgebung; das Kostenbuch liegt im Benutzerdatenordner und geht über `AppData` (atomar mit Entwurfsdatei und Umbenennen).
- 2026-12-19: Messung des ersten vollen Laufs auf diesem Rechner (Linux, 8 Kerne; Umgebung `/home/luis/Minimap` mit 8 Worktrees; 701 Transkripte von 49 Sessions samt Subagenten, etwa 1,1 GB unter `~/.claude/projects/`; echter Leser und echtes Schreiben in einen Wegwerfordner, nichts davon im Repo): erster Lauf 9,0 s; Neustart mit gespeichertem Stand (Datei lesen, prüfen, nur Neues lesen) 145 ms; erneutes Lesen ohne Änderung 110 ms (vor allem `open`/`stat` der 701 Dateien). Die Datei `cost-book-<Schlüssel>.json` hat 3,62 MB (eingerückt, wie `AppData` schreibt; ohne Einrückung 2,24 MB). Davon sind die gezählten `message.id`s (42 552 Stück) 1,32 MB, die Pfade geänderter Dateien (1161) 0,11 MB. Weil die Datei so groß ist, schreibt das Kostenbuch nur bei Änderungen und höchstens alle 15 s; der Rest beim Abbau. Vorschlag zum Verkleinern, ohne die Zählung zu ändern: die IDs nur gekürzt speichern (etwa die ersten 12 Zeichen eines Hashes; der Leser vergleicht dann Hashes) und diese Datei ohne Einrückung schreiben, zusammen etwa 40 % der heutigen Größe. Nicht umgesetzt.
