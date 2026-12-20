# 69: Agentenprofil in die Formate der Werkzeuge abbilden

**What to build:** Eine reine Funktion macht aus einem Profil unter `.minimap/agents/` die Dateien für Claude Code, Codex und Gemini CLI, mit Marker und Prüfsumme, und bestimmt aus einer vorhandenen Datei ihren Zustand.

**Type:** task

**Status:** ready-for-agent

Plan: [Agenten nach außen](../specs/agenten-nach-aussen.md) · G4, G6, G7, G10, G14, G15, Abbildung · Einstieg `src/shared/agent-profiles/model.ts`, neu `src/shared/agent-profiles/export/`

[Spec](../specs/agenten-nach-aussen.md) · [ADR 0041](../../../docs/adr/0041-eigene-agenten-dateien-fuer-minimap-agenten.md)

## Abnahmekriterien

- [ ] Abbildung nach der Tabelle und G4, G7, G10, G14, G15 der Spec für `.claude/agents/minimap-<id>.md`, `.codex/agents/minimap-<id>.toml` und `.gemini/agents/minimap-<id>.md`, als Fixtures unter `fixtures/agenten-nach-aussen/` (Profil, erwartete Dateien).
  - Prüfung: standard · Unit-Test mit den Fixtures je Format · manual
- [ ] Nie `permissionMode`, `hooks`, `mcpServers`, `skills` oder Befehle; `read-only` schränkt ein, `edit` und `full` lassen das Feld weg; ein Modell nur beim Anbieter des Profils.
  - Prüfung: standard · Unit-Test je Fähigkeit · manual
- [ ] Profile mit `activation: disabled` oder `provider: mailbox` ergeben keine Datei.
  - Prüfung: standard · Unit-Test · manual
- [ ] Zustand aus der vorhandenen Datei: *nicht eingerichtet* (fehlt), *aktuell*, *veraltet* (Marker passt, Profil anders), *abweichend* (Prüfsumme passt nicht), *verwaist* (Marker ohne Profil), *fremd* (kein Marker: Minimap fasst sie nie an).
  - Prüfung: standard · Unit-Test je Zustand · manual
- [ ] Die Namen der Lesewerkzeuge von Gemini CLI sind gegen dessen Dokumentation geprüft und in der Recherche belegt.
  - Prüfung: review · Quellen in `research/agenten-nach-aussen/agenten-dateien.md` · manual
- [ ] Die erzeugten Dateien lesen sich mit den Regeln der Werkzeuge (Pflichtfelder, gültiges TOML und YAML) – Test je Format.
  - Prüfung: standard · Unit-Test: Parser für YAML und TOML, Pflichtfelder je Werkzeug · manual

## Comments

20.12.2026 · Grilling G1 bis G15 angenommen. Übergabe an den Autopilot.
