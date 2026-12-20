# 69: Agentenprofil in die Formate der Werkzeuge abbilden

**What to build:** Eine reine Funktion macht aus einem Profil unter `.minimap/agents/` die Dateien für Claude Code, Codex und Gemini CLI, mit Marker und Prüfsumme, und bestimmt aus einer vorhandenen Datei ihren Zustand.

**Type:** feature

**Status:** needs-info — offene Fragen 2, 3 und 6 der Spec, ADR 0041 vorgeschlagen

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Abbildung nach A3 der Spec für `.claude/agents/minimap-<id>.md`, `.codex/agents/minimap-<id>.toml` und `.gemini/agents/minimap-<id>.md`, als Fixtures unter `fixtures/agenten-nach-aussen/` (Profil, erwartete Dateien).
- [ ] Nie `permissionMode`, `hooks`, `mcpServers`, `skills` oder Befehle; `read-only` schränkt ein, `edit` und `full` lassen das Feld weg; ein Modell nur beim Anbieter des Profils.
- [ ] Profile mit `activation: disabled` oder `provider: mailbox` ergeben keine Datei.
- [ ] Zustand aus der vorhandenen Datei: *nicht eingerichtet* (fehlt), *aktuell*, *veraltet* (Marker passt, Profil anders), *abweichend* (Prüfsumme passt nicht), *fremd* (kein Marker: Minimap fasst sie nie an).
- [ ] Die erzeugten Dateien lesen sich mit den Regeln der Werkzeuge (Pflichtfelder, gültiges TOML und YAML) – Test je Format.
