---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 102: „+“ nimmt die kleinste freie Zahl

**What to build:** „+“ öffnet einen unbenannten Workspace-Tab mit der kleinsten freien Zahl: Mit „Workspace 1“ und „Workspace 3“ offen heißt der neue „Workspace 2“, nicht „Workspace 4“.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offen aus 93 (Kriterium „kleinste freie Zahl“). Heute zählt die Nummer nur hoch. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Mit „Workspace 1“ und „Workspace 3“ offen öffnet „+“ „Workspace 2“; ohne Lücke die nächste Zahl
  - Prüfung: standard · Unit-Test der Namensvergabe · studio
- [ ] Gespeicherte Workspaces mit dem Namen „Workspace n“ zählen als belegt
  - Prüfung: standard · Unit-Test · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
