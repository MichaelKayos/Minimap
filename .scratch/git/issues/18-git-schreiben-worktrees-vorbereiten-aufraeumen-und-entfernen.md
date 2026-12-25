# 18: Git schreiben: Worktrees vorbereiten, aufräumen und entfernen, Prüfstand speichern

**What to build:** Ein Aufrufer mit `control` bereitet einen Worktree vor, räumt ihn auf, entfernt ihn, verwirft einen halb angelegten, löscht einen stehen gelassenen Branch, entfernt verwaiste Einträge und speichert den Prüfstand der Dateien eines Tickets, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 17, 11, sessions/73

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 122, 123, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (8): `git.saveFileReview`, `git.discardIncomplete`, `git.prepareWorktree`, `git.cancelPreparation`, `worktrees.cleanUp`, `worktrees.removeWorktree`, `worktrees.deleteKeptBranch`, `worktrees.removeEntries`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G4. Präfix der Operationen: `git.*` (E146). `git.revokeSetupApproval` steht in 17.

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
- [ ] `git.prepareWorktree` antwortet als Strom mit den Schritten (heute `git.preparation`) und endet mit dem Ergebnis. Ohne Zustimmung aus 17 führt es keinen Befehl aus und antwortet wie heute mit `approval`. `git.cancelPreparation` wird der Abbruch des Stroms.
  - Prüfung: critical · Test: Ohne Zustimmung startet kein Prozess; ein Abbruch beendet alle gestarteten Prozesse · manual
- [ ] `worktrees.cleanUp` und `worktrees.removeWorktree` beenden die Sessions aus `end` über das Beenden aus sessions/73 und warten auf eine laufende Vorbereitung. Lässt sich eine Session nicht beenden, bleibt der Worktree stehen, und die Antwort nennt den Grund.
  - Prüfung: critical · Test mit einer Session, die sich nicht beenden lässt; Test während einer Vorbereitung · manual
- [ ] `git.saveFileReview` wird geteilt: Die angenommenen Dateien speichert die Operation, das Feld `position` (Scrollstand, Filter) bleibt beim Fenster (E122). `git.discardIncomplete` verwirft nur nach frischer Prüfung im Kern.
  - Prüfung: standard · Test: Operation ohne `position`; Test mit einem Worktree, der inzwischen vollständig ist · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; A11, E267, E278). `git.prepareWorktree` kopiert über `.worktreeinclude` nichts daraus in den Worktree und nennt es nicht, auch nicht, wenn das Fenster ruft: Die Regel steht in `copyIncluded` und kommt mit agenten-zugriff/65; die übrigen Dateien kopiert es. `worktrees.cleanUp`, `worktrees.removeWorktree` und `git.discardIncomplete` weisen einen Ordner ab, der den Datenordner enthält oder, außer im Sandbox-Ordner, darin liegt; `git.saveFileReview` nimmt keinen Pfad dorthin an.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe; Test: `.worktreeinclude` nennt ein ignoriertes Whiteboard, im Worktree entsteht keine Kopie; Test mit einem Worktree einer Sandbox im Datenordner: Vorbereiten und Entfernen gehen · manual

## Comments

- 2026-12-25 (Art-Director, E278): Letztes Kriterium neu (PLAN79-9): Im Worktree wäre die Kopie eine gewöhnliche Datei, die keine Prüfung mehr erkennt. Was ein vom Nutzer zugelassener Befehl aus `.minimap/worktree.json` liest, begrenzt es nicht. Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
- 2026-12-25 (EIN284-1): Letztes Kriterium geschärft: Die Regel sitzt an der Kopie selbst, nicht an der Operation, weil auch der Autopilot die Vorbereitung ohne Operation ruft. Ein Worktree gehört dem Agenten, der darin startet; darum gilt sie auch für das Fenster. Der Rest bleibt.
