# 27: Persönliche Spalten und Kartendetails konfigurieren

**What to build:** Ergänze Kanban-Einstellungen und den Direkteinstieg vom Board.

**Type:** task

**Blocked by:** 16, 26

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q10, Q11, Q18, Q19, Q24.

Einstieg über #settings=board, #view=kanban, preferenceColumnList. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Eigenen Spaltennamen anlegen, umbenennen und per Tastatur umsortieren. Tests belegen stabile IDs, validierte Namen und Schutz belegter sowie fester Spalten.
- [ ] Standardspalte einschließlich Vorrat und Keine Spalte steuert neue Boardkarten. Spalten-Plus und Planung haben Vorrang. Ausblenden von Metadaten oder Projektverknüpfung löscht sie nicht.
- [ ] Abbruch, Neustart und Zurücksetzen erhalten Zuordnungen. Tests prüfen unveränderte Workflow-Spalten und unveränderte Projektdateien.
- [ ] „Spalten“ am Board öffnet direkt den Kanban-Bereich desselben Einstellungsentwurfs. Namen werden getrimmt, sind höchstens 32 Zeichen lang und unabhängig von Großschreibung eindeutig. Vorrat, Erledigt und Keine Spalte sind reserviert.
- [ ] Eine belegte oder vorgegebene Spalte kann nicht gelöscht werden. Beim Entfernen einer leeren benutzerdefinierten Standardspalte wird Geplant vorgewählt. Die zwei Schalter für Quelle und Metadaten wirken getrennt, der Elternbezug eines Schritts bleibt sichtbar.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
