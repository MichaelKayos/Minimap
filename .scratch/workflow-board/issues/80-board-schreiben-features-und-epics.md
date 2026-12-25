# 80: Board schreiben: Features und Epics

**What to build:** Ein Aufrufer mit `control` legt Features an, ändert sie, ordnet sie Epics zu, stellt sie ein und verknüpft Sessions mit Features und Epics, ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, 72

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 124, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (7): `workflow.createFeature`, `workflow.editFeature`, `workflow.linkFeatureSession`, `workflow.linkEpicSession`, `workflow.unlinkFeatureSession`, `workflow.assignEpic`, `workflow.sunsetFeature`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B3. Präfix der Operationen: `board.*` (E146).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Die Operation zu `workflow.editFeature` nimmt kein Feld `autopilot`: Die Autopilot-Marke setzt nur `workflow.setFeatureAutopilot` aus 86 (E124). Das Fenster setzt die Marke beim Bearbeiten eines Features darüber.
  - Prüfung: critical · Test: Schema ohne `autopilot`; Komponententest: „Feature bearbeiten“ setzt und entfernt die Marke weiter · manual
- [ ] `workflow.createFeature` mit `startSession` legt nur das Ticket „Erstes Konzept“ an und startet keine Session. Der Wächter eines neu angelegten Basisordners gehört zur Umgebung, nicht zu einem Fenster.
  - Prüfung: standard · Test ohne Fenster: Feature in einem neuen Basisordner, der Strom des Boards aus 71 meldet es · manual
- [ ] `workflow.linkEpicSession` schreibt nur ins Profil (`epic-sessions.json`), nie ins Repository.
  - Prüfung: standard · Test: kein geänderter Pfad im Projektordner · manual

## Comments

- 2026-12-25 (ABGLEICH-4): Die Marke `fastlane` setzt nur der Mensch, wie `autopilot` (E258; für Pull Requests E264). `workflow.editFeature` nimmt seit #333 auch das Feld `fastlane` (`src/shared/contract/workflow.ts`). Für die Operation gilt dasselbe wie im fünften Kriterium für `autopilot`: Sie nimmt es nicht; die Marke setzt nur `workflow.setFeatureFastlane` (86).
- 2026-12-25 (Einordnung von #284): Kein neues Kriterium. Das Feature „Ohne Feature“ ist ein gewöhnlicher Ordner mit `imported_bucket: "without-feature"` in `spec.md`; Bearbeiten, Epic und Einstellen gehen im Fenster wie bei jedem anderen, und die Operationen halten es ebenso. Beim Vergleich der Dateien gehört ein solches Feature dazu: Das Feld muss jede Änderung überstehen, sonst legt das nächste Ticket ohne Feature einen zweiten Ordner an.
