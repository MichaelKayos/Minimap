# 15: Git schreiben: Branches, Verlauf ändern, Merge und Rebase fortsetzen

**What to build:** Ein Aufrufer mit `control` wechselt und legt Branches an, folgt einem entfernten Branch, löscht einen lokalen Branch, ändert den Verlauf und setzt einen Merge oder Rebase fort oder bricht ihn ab, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 09

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (1): `gitActions.run`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G3. Präfix der Operationen: `git.*` (E146).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Von `gitActions.run` wird je Art eine Operation (E116), hier: `switch`, `create-branch`, `track`, `delete-branch`, `revision`, `interactive-rebase`, `abort` und `continue`.
  - Prüfung: standard · Test je Art über Fenster und CLI · manual
- [ ] Jede Art, die heute rückfragt (`panel-delete.ts`, `operation-plan.ts`), führt nur mit `confirmed: true` aus und antwortet sonst mit `confirm`. Die Belegung des Hauptordners durch Sessions prüft der Kern bei der Ausführung erneut.
  - Prüfung: critical · Test je Art ohne Bestätigung: Branches und Verlauf unverändert; Test mit einer Session im Hauptordner · manual
- [ ] Ein abgebrochener oder gescheiterter Lauf lässt das Repository in einem gültigen Zustand: Ein begonnener Merge oder Rebase steht als solcher im Stand und lässt sich mit `continue` oder `abort` beenden.
  - Prüfung: critical · Test mit einem Abbruch mitten im Rebase · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; A11, E267, E278). Würde eine Art, auch `abort` und `continue`, dort eine Datei anlegen, überschreiben oder löschen, antwortet sie mit einem geschlossenen Grund, bevor sie beginnt; Arbeitsordner, Index und Branches bleiben unverändert. Für `owner` bleibt es wie vorher.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Art eine Zeile mit Probe; Test mit einem Whiteboard, das der andere Stand anders enthält, und einem, das er nicht enthält · manual

## Comments

- 2026-12-25 (Art-Director, E278): Letztes Kriterium neu (PLAN79-9). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
