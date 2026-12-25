# 87: Workflows: Workflow als Skill schreiben, nur der Mensch

**What to build:** Den Skill-Ordner eines Workflows schreiben, umbenennen und entfernen sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, 86

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 146, 107

**Anforderungen:** A2, A4, A23

Einträge (3): `workflows.skillWrite`, `workflows.skillRename`, `workflows.skillRemove`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B8. Präfix der Operationen: `workflows.*` (E146). `workflows.skillState` steht in 73.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Die Operationen schreiben nur unter `.claude/skills/` und `.agents/skills/` und entfernen nur Ordner mit dem Marker des Workflows; ein Ordner ohne Marker bleibt unberührt, und die Antwort nennt einen geschlossenen Grund.
  - Prüfung: critical · Test mit einem Ordner gleichen Namens ohne Marker · manual
- [ ] Im Fenster bleibt der Weg aus ADR `0028` und ADR `0035`: geschrieben wird nur auf Klick, nach dem Diff aus `workflows.skillState`.
  - Prüfung: standard · Bestehende Tests der Skill-Ansicht laufen · manual

## Comments
