# 16: Git schreiben: holen, ziehen und veröffentlichen

**What to build:** Ein Aufrufer mit `control` holt und zieht von der Gegenstelle, schiebt Commits hinaus, veröffentlicht ein Tag und löscht einen entfernten Branch; der Lauf antwortet als Strom mit seiner Ausgabe und lässt sich abbrechen, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 15

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 139, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (2): `gitActions.run`, `gitActions.cancel`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G3. Präfix der Operationen: `git.*` (E146). Fensterprivat und in keiner Gruppe: `gitActions.answer`, `gitActions.input`, `gitActions.resize`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] Von `gitActions.run` wird je Art eine Operation (E116), hier: `fetch`, `pull`, `push`, `push-upstream`, `publish-tag`, `force-push` und `delete-remote-branch`. Jede antwortet als Strom mit der Ausgabe (heute `gitActions.output`) und endet mit dem Ergebnis; `gitActions.cancel` wird der Abbruch des Stroms.
  - Prüfung: standard · Test je Art gegen ein Repository mit Gegenstelle aus `tests/fakes/` · manual
- [ ] `push`, `push-upstream`, `publish-tag`, `force-push` und `delete-remote-branch` wirken nach außen: Sie führen nur mit `confirmed: true` aus und antworten sonst mit `confirm`; an der Gegenstelle ändert sich dann nichts (E116).
  - Prüfung: critical · Test je Art ohne Bestätigung gegen die Gegenstelle · manual
- [ ] Fragt Git nach einer Eingabe und führt kein Fenster den Lauf, endet er mit dem Grund aus 10. Eingabe und Größe des Terminals (`gitActions.input`, `gitActions.resize`) und die Antwort auf eine Rückfrage (`gitActions.answer`) bleiben beim Fenster.
  - Prüfung: critical · Test ohne Fenster mit einem Git, das nach Anmeldedaten fragt · manual
- [ ] Für jeden anderen Aufrufer als `owner` geht `pull` durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): Brächte das Ziehen dort eine Datei hinein oder änderte oder löschte eine, antwortet es mit einem geschlossenen Grund, und der Arbeitsordner bleibt unverändert. Die Ausgabe des Stroms nennt keine Datei daraus. Für `owner` bleibt es wie vorher.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: Zeile mit Probe für `pull` und für die Ausgabe jeder Art; Test mit einer Gegenstelle, die ein Whiteboard geändert hat · manual

## Comments

- 2026-12-25 (Art-Director, E278): Letztes Kriterium neu (PLAN79-9). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
