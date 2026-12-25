# 13: Git: Datei eines Worktrees in der Vorschau zeigen

**What to build:** Ein Aufrufer zeigt eine Datei eines Worktrees in der Vorschau eines Fensters.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 12

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 121, 146, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (1): `git.showWorktreeFile`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G6. Präfix der Operationen: `git.*` (E146). Fensterprivat und in keiner Gruppe: `git.openWorktreeFile` und `worktrees.openFolder` (E116); den Pfad eines Worktrees liefert der Strom der Worktrees aus 12.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] `git.showWorktreeFile` wird eine Operation mit Wirkung `navigate` und Stufe `view` (E121); sie nimmt `slot` und antwortet ohne Fenster mit `no-window`.
  - Prüfung: standard · Test mit und ohne Fenster · manual
- [ ] Sie zeigt nur Dateien aus Worktrees, die der Kern für diese Umgebung kennt; den Inhalt liefert weiter `preview.update`.
  - Prüfung: critical · Test mit einem Pfad außerhalb der Worktrees · manual

## Comments
