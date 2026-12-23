# 56: Skill `workflow-entwerfen` für fremde Agenten

**What to build:** Ein anbieterneutraler Skill beschreibt, wie ein Agent einen Workflow-Entwurf bearbeitet: lesen, ändern, rendern, ansehen, wiederholen, mit CLI, MCP oder ohne Minimap direkt in der BPMN-Datei. Er liegt nach ADR 0035 als eigener Ordner mit Marker unter `.claude/skills/` und `.agents/skills/`, nur auf Klick.

**Type:** task

**Blocked by:** 31, 54, 58

**Status:** ready-for-agent

Plan: [Workflows mit Agenten entwerfen](../specs/workflows-mit-agenten-entwerfen.md) · W10 · Einstieg Skill-Erzeugung aus `src/shared/workflows/skill/` (Ticket 29), „Projekt einrichten …“

## Abnahmekriterien

- [ ] Der Skill nennt CLI-Befehle und MCP-Werkzeuge aus dem Katalog, nie Namen nur eines Anbieters; ohne Minimap verweist er auf die Datei und die Grenzen (kein Bild, keine Prüfung).
  - Prüfung: review · Skill-Prüfung aus Ticket 30 · manual
- [ ] Er wird nur auf Klick mit Diff geschrieben, mit Marker, in beiden Zielen.
  - Prüfung: standard · Test aus Ticket 31 wiederverwendet · manual

## Comments

20.12.2026 · Aus dem Wunsch „Workflows mit Agenten entwerfen“; abgestimmt mit agenten-zugriff (Session „Agent access to Minimap“). Offen vor dem Bau: O3 (mit „Projekt einrichten …“ oder nur in der Doku). Prüftiefen sind Vorschläge.

20.12.2026 · Grilling: Empfehlungen O1–O5 angenommen. O3 entschieden: der Skill kommt mit „Projekt einrichten …“, nur auf Klick mit Diff.

20.12.2026 · Manuelle Prüfung (Person, braucht Konten bei Codex und Claude): ein Eval nach Ticket 36 ändert mit beiden einen Beispielentwurf über die CLI und holt ein Bild.

20.12.2026 · Übergabe an den Autopilot.
