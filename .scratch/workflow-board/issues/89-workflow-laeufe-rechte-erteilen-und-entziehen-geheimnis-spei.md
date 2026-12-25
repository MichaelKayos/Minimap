# 89: Workflow-Läufe: Rechte erteilen und entziehen, Geheimnis speichern, Auslöser aktivieren, nur der Mensch

**What to build:** Die Rechte eines Workflows erteilen und entziehen, ein Geheimnis speichern und einen Auslöser aktivieren sind Operationen, die das Tor nur vom Fenster annimmt; das Erteilen ist vom Ausführen getrennt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, 88, 78

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 76, 123, 136, 143, 146, 151, 107

**Anforderungen:** A2, A4, A23

Einträge (3): `workflowRuns.revoke`, `workflowRuns.saveSecret`, `workflowRuns.activate`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B10. Präfix der Operationen: `workflows.*` (E146). Abweichung von der Reihenfolge „schreibend vor nur der Mensch“: Diese Gruppe steht vor 90, weil der Start ohne `keys` sonst im Fenster nichts mehr erteilen könnte. `workflowRuns.activate` bleibt nach E151 dem Menschen vorbehalten; `workflowRuns.testService` steht nach E123 in 90.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Eine neue Operation erteilt die Rechte des Wirkungsplans einer Fassung (heute `keys` in `start`, `activate` und `testService`), die Rechte aufgerufener Workflows (`calls`) und die Zustimmung für einen Eingreifer (heute `authorize` in `control`). E123 nennt sie `workflowRuns.grant`; sie führt nichts aus.
  - Prüfung: critical · Test je Art der Erteilung: Register geändert, kein Lauf gestartet; Test je Art von Aufrufer · manual
- [ ] `workflowRuns.start`, `activate`, `testService` und `control` nehmen kein `keys` und kein `authorize` mehr. Das Fenster erteilt zuerst und ruft dann; Starten, Aktivieren und Probelauf im Fenster arbeiten unverändert.
  - Prüfung: critical · Schemas im Diff; bestehende Tests der Läufe laufen; die betroffenen E2E-Journeys · manual
- [ ] Das Register der Freigaben liegt nur im Profil, und ist es unlesbar, gilt nichts als erteilt (E136). Der Wert eines Geheimnisses steht in keiner Antwort, keinem Protokoll und keinem Journal.
  - Prüfung: critical · Test mit unlesbarem Register: Start antwortet `denied`; Suche nach dem Wert in Antwort und Protokoll · manual

## Comments
