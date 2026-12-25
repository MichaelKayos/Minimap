# 73: Workflows lesen: Bibliothek, Fassungen, Export und Zustand als Skill

**What to build:** Ein Aufrufer listet die Workflows einer Umgebung, liest Entwurf und veröffentlichte Fassungen, prüft einen Import-Text, bekommt einen Workflow als XML, Paket oder Markdown und sieht den Zustand des Workflows als Skill, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, 79

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 146, 107

**Anforderungen:** A2, A4, A5

Einträge (6): `workflows.inspect`, `workflows.exportFile`, `workflows.list`, `workflows.open`, `workflows.version`, `workflows.skillState`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B6 und B8. Präfix der Operationen: `workflows.*` (E146). Abweichung von der Erhebung: `workflows.skillState` kommt aus B8 hierher, weil B8 sonst nur Operationen für den Menschen enthält (87). Die Interzeptoren der Workflows bleiben, wo sie sind; ihr Umzug zum Host-Dienst gehört zu erweiterungen/56.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] `workflows.exportFile` liefert Text und öffnet keinen Dialog; den Speicherdialog führt weiter das Fenster.
  - Prüfung: standard · Test ohne Fenster: Text in der Antwort, kein Dialog · manual
- [ ] `workflows.skillState` zeigt Zustand und Diff, schreibt nichts und antwortet ohne offene Umgebung mit `folder-not-open`.
  - Prüfung: standard · Test: kein geänderter Pfad unter `.claude/skills/` und `.agents/skills/` · manual

## Comments
