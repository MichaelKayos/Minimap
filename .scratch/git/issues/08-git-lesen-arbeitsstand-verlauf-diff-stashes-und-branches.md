# 08: Git lesen: Arbeitsstand, Verlauf, Diff, Stashes und Branches

**What to build:** Ein Aufrufer liest im Hauptordner einer Umgebung Arbeitsstand, Verlauf, Commits, Diffs, Stashes, Branches und den Vergleich zweier Stände und prüft Git-Installation und Repository, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A5

Einträge (13): `gitActions.discardPreview`, `gitActions.requirement`, `gitActions.sessionsInFolder`, `gitBar.compare`, `gitBar.inspect`, `gitBar.workingState`, `gitBar.history`, `gitBar.commit`, `gitBar.diff`, `gitBar.stashes`, `gitBar.stashFiles`, `gitBar.syncInfo`, `gitBar.branches`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G1. Präfix der Operationen: `git.*` (E146), auch für die Einträge aus `gitActions`, `gitBar` und `worktrees`; die Namen legt das Ticket fest.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `gitActions.requirement` wird ein Strom: Momentaufnahme und Änderungen ersetzen `gitActions.installationChanged`; `refresh` prüft die Installation neu.
  - Prüfung: standard · Test: Momentaufnahme und Änderung nach einem Wechsel der Installation · manual
- [ ] Die Operationen trägt die Kern-Erweiterung `git` bei: Ist sie abgeschaltet, fehlen sie in `catalog.list`, und ein Aufruf antwortet mit einem geschlossenen Grund.
  - Prüfung: standard · Test mit dem Schalter der Erweiterung · manual
- [ ] `gitActions.sessionsInFolder` liest die Sessions frisch und antwortet mit `null` oder `preview-unavailable`, wenn sich die Belegung nicht klären lässt, nie mit einer leeren Liste.
  - Prüfung: standard · Test mit einer Belegung, die sich nicht klären lässt · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278). Dateien daraus fehlen in jeder Liste und in jedem Patch (Arbeitsstand, Vergleich, Commit, Stash, Vorschau des Verwerfens), auch in einem früheren Stand; `gitBar.diff` und `gitBar.inspect` antworten auf einen Pfad dorthin mit einem geschlossenen Grund. Für `owner` bleibt es wie vorher.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe, mit einem Repository über dem Datenordner und einem darin; Test: Datei nicht verfolgt, geändert, vorgemerkt, in einem Commit und in einem Stash · manual

## Comments

- 2026-12-25 (zweite Prüfung der Einordnung von #79): Letztes Kriterium neu. `gitBar.diff` liest auch eine nicht verfolgte Datei als Patch (`untrackedPatch` in `src/main/git/git-bar.ts`); der Schutz aus dateien/93 und 97 wäre über Git zu umgehen.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
