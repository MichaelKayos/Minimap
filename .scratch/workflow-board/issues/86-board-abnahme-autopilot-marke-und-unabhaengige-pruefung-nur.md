# 86: Board: Abnahme, Autopilot-Marke und unabhängige Prüfung, nur der Mensch

**What to build:** Abnehmen und zurückgeben, schnell abnehmen, ein Prüfergebnis übernehmen, die Autopilot-Marke setzen und die unabhängige Prüfung schalten sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, 85, 75

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 88, 124, 132, 146, 107

**Anforderungen:** A2, A4, A23, A28

Einträge (5): `workflow.decide`, `workflow.quickAccept`, `workflow.adoptReview`, `workflow.setFeatureAutopilot`, `workflow.setIndependentReview`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B3, B4 und B5. Präfix der Operationen: `board.*` (E146). Abweichung von der Erhebung: Die fünf Einträge stehen dort als schreibend mit `control`; E124 behält Abnahme und Autopilot-Marke dem Menschen vor, E132 mit E88 den Schalter der unabhängigen Prüfung.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `workflow.quickAccept` stellt das Token der Rücknahme über den Dienst aus 75 aus; `workflow.decide` bleibt eine Operation für Abnahme und Rückgabe.
  - Prüfung: standard · Test: Das Token aus der Operation gilt für `workflow.undoQuick` · manual
- [ ] `workflow.setIndependentReview` trägt Rechte, weil eingeschaltet Prüfläufe ohne Klick starten (E132): Der Wert liegt nie im Projektordner, und ist er unlesbar, gilt „aus“ (A28).
  - Prüfung: critical · Test mit unlesbarer Datei: kein Prüflauf startet · manual
- [ ] Abnahme, Rückgabe, Autopilot-Marke und Schalter arbeiten im Fenster unverändert, jetzt durch das Tor als `owner`.
  - Prüfung: standard · Bestehende Tests der Prüfung laufen; die betroffenen E2E-Journeys · manual

## Comments

- 2026-12-25 (ABGLEICH-4): Pull Request #333 hat den Eintrag `workflow.setFeatureFastlane` (`workflow.set-feature-fastlane`) gebracht, den weder dieses Ticket noch die Tabelle der Einordnung nennt. Er gehört hierher: Die Marke `fastlane` setzt nur der Mensch, wie `autopilot` (E258), also mit dem Merkmal „nur der Mensch“ aus dem vierten Kriterium. Das Label `fastlane` am Pull Request (`pull-requests.set-fastlane`) ist ebenso dem Menschen vorbehalten (E264), steht aber im Bereich Git; die Operation baut git/21.
