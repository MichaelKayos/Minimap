# 24: Studio-Werkzeug report_result

**What to build:** Ein Minimap-eigener MCP-Server „Studio“ je Start mit dem Werkzeug `report_result`, über das der Agent sein Ergebnis je Rückmeldung meldet (N4).

**Type:** task

**Blocked by:** 06, 18

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Recherche](../research/README.md), Konzept „Native Agenten-Sessions“ (PR 20, `.scratch/native-agent-sessions/spec.md`)

## Abnahmekriterien

- [ ] `report_result` nimmt Auftrag, Rückmeldung, Änderung, Dateien, offene Punkte und Prüfung (geprüft im Prüftab / nicht geprüft) entgegen, validiert mit Valibot.
- [ ] Ergebnis setzt die Rückmeldung auf „Zur Prüfung“ und schreibt `## Ergebnis` in die Auftragsdatei mit.
- [ ] Je Anbieter nur, wenn Spike 06 für ihn grün ist; sonst bleibt der Dateiweg.
- [ ] Ungültige oder fremde Aufrufe werden abgewiesen und im Verlauf als Wort gezeigt.

## Comments
