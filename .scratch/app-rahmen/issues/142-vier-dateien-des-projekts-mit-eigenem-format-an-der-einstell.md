# 142: Vier Dateien des Projekts mit eigenem Format an der Einstellungsschicht

**What to build:** `.minimap/workflow.json`, `.minimap/worktree.json`, `.minimap/studio/design-systems.json` und `ENVIRONMENT.md` führt E131 als Einstellungen. Sie haben ein eigenes Format und eigene Schreibwege (ADR 0038); das Ticket bindet sie an die Schicht.

**Type:** task

**Blocked by:** 120

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 101, 131, 181

**Anforderungen:** A14

Zeilen der Einordnung (4 von 67): `.minimap/workflow.json`, `.minimap/worktree.json`, `.minimap/studio/design-systems.json`, `ENVIRONMENT.md`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md). Entschieden mit E181: Format, Ort und Schreibweg bleiben; die Schicht führt je Datei eine Definition, die auf die Datei verweist, damit Liste, Suche und Seite sie finden.

## Abnahmekriterien

- [ ] `settings.list` und `settings.describe` nennen die vier Dateien mit Geltung `folder`.
  - Prüfung: standard · Test gegen Tabelle D der Einordnung · manual
- [ ] Jede Datei hat weiter genau einen Schreiber; Format und Ort bleiben (ADR 0038). Geschrieben wird über die Operation des Eigentümers, nie über `settings.set` (E181).
  - Prüfung: critical · Grenztest: kein zweiter Schreiber; Dateien vor und nach gleich · manual
- [ ] Die Befehle aus `.minimap/worktree.json` laufen weiter erst nach der Freigabe im Profil.
  - Prüfung: critical · Test ohne und mit Freigabe · manual

## Comments
