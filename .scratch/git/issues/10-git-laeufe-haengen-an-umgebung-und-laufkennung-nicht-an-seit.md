# 10: Git-Läufe hängen an Umgebung und Laufkennung, nicht an Seite und `requestId`

**What to build:** Ein Lauf von `gitActions.run` und ein Vorschlag für eine Commit-Nachricht werden je Umgebung unter einer eigenen Kennung geführt und lassen sich ohne Fenster starten, lesen und abbrechen; heute hängen sie an `pageId` und `requestId` eines Fensters und enden mit ihm.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 116, 139

**Anforderungen:** A2, A4, A25, A26

Erhebung: [Git, Worktrees und Pull Requests](../../architecture/research/einordnung/a-git.md), „Tiefe Bindung an ein Fenster“ (1) und „`gitActions.run` und was nach außen wirkt“. Git startet seine sichtbaren Läufe weiter selbst (E139). Die Operationen dazu stehen in 09, 15 und 16.

## Abnahmekriterien

- [ ] Der Dienst führt jeden Lauf je Umgebung unter einer Kennung, die der Kern vergibt. Start, Abbruch und Ausgabe nehmen Umgebung und Kennung, keine Seite. „Höchstens eine Aktion je Ordner“ (`busy`) gilt über alle Aufrufer.
  - Prüfung: standard · Unit-Test des Dienstes; Test: zwei Aufrufer, der zweite bekommt `busy` · manual
- [ ] Die Ausgabe eines sichtbaren Laufs (`fetch`, `pull`, `push`, `push-upstream`, `publish-tag`, `force-push`, `delete-remote-branch`) ist je Lauf ohne Fenster lesbar, von Beginn an und fortlaufend. Das Fenster bekommt `gitActions.output` wie heute.
  - Prüfung: standard · Test: Ausgabe eines Laufs ohne Fenster lesen · manual
- [ ] Jede Rückfrage, die ein Lauf heute an das Fenster stellt (`gitActions.question`), wird ein geschlossener Grund: Ohne Bestätigung endet der Lauf mit `confirm` und der Frage als Daten und ändert nichts; mit `confirmed: true` führt er aus. Die Route des Fensters fragt wie heute und ruft danach mit Bestätigung.
  - Prüfung: critical · Test je Stelle, die heute `confirm` ruft (`panel-push.ts`, `panel-delete.ts`, `panel-stash.ts`, `panel-commit.ts`, `operation-plan.ts`) · manual
- [ ] Fragt Git in einem Lauf nach einer Eingabe (`gitActions.prompt`, etwa Anmeldedaten) und führt kein Fenster den Lauf, endet er mit einem geschlossenen Grund, statt zu warten. Der Prozess und alles, was er startete, ist danach beendet, unter Windows, macOS und Linux.
  - Prüfung: critical · Test mit einem Git, das nach einer Eingabe fragt: Der Lauf endet, kein Prozess bleibt; dazu ein `*.platform.test.ts` · manual
- [ ] Ein Lauf, den ein Fenster startete, endet weiter mit diesem Fenster. Ein Lauf eines anderen Aufrufers endet mit seinem Ergebnis, einem Abbruch oder dem Ende der Umgebung; danach bleibt kein Prozess.
  - Prüfung: critical · Test beider Fälle · manual
- [ ] Der Vorschlag für eine Commit-Nachricht (`gitActions.suggestCommit`, `gitActions.cancelSuggest`) läuft ebenso je Umgebung und Kennung.
  - Prüfung: standard · Test ohne Fenster mit einem Lauf zum Modell aus `tests/fakes/` · manual
- [ ] Im Fenster ändert sich nichts: Das Terminal eines sichtbaren Laufs, Eingabe (`gitActions.input`), Größe (`gitActions.resize`) und Rückfrage arbeiten wie bisher.
  - Prüfung: standard · Bestehende Tests der Git-Leiste laufen; die betroffenen E2E-Journeys · manual

## Comments
