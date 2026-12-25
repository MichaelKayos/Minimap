---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
  - docs/agents/issue-tracker.md
  - docs/agents/triage-labels.md
---

# 101: Alte Tickets 40 bis 90 mit dem Code abgleichen

**What to build:** Jedes offene Ticket von app-rahmen mit der Nummer 40 bis 90 wird mit dem Code auf `main` verglichen und bekommt einen Status, der dazu passt. Viele stehen noch auf `ready-for-agent`, obwohl sie gebaut sind (etwa die Workspace-Bibliothek um 56 bis 62: `stores/workspace-library.ts`, `WorkspaceSwitcher.vue`, `SidebarWorkspaceList.vue`); der Autopilot würde sie sonst erneut bauen. Kein Produktcode.

**Type:** task

**Status:** needs-triage

Plan: [Tabs im Hauptbereich](../specs/tabs.md), Entscheidung 28 (Übergabe nur 91 bis 100, alte Tickets räumt eine eigene Sitzung auf). Ein Urteil je Ticket:

- **gebaut:** belegbare Kriterien abhaken, in die Prüfspalte (wie „Closing implementation tickets“ in `docs/agents/issue-tracker.md`), nicht schließen;
- **teils gebaut:** was fehlt, steht unter `## Comments`;
- **offen:** bleibt, wie es ist;
- **abgelöst durch die Tabs** (`parked`, Detailansicht als eigene Betriebsart, „Aktuelle Anordnung“, siehe „Was abgelöst wird“ im Plan): `wontfix` mit Verweis auf das ablösende Ticket aus 91 bis 100.

## Abnahmekriterien

- [ ] Jedes offene Ticket 40 bis 90 hat ein Urteil mit Beleg (Datei, Test oder Commit) unter `## Comments`
  - Prüfung: standard · Stichprobe von fünf Urteilen gegen den Code · manual
- [ ] Kein Ticket steht mehr auf `ready-for-agent`, das schon gebaut oder durch die Tabs abgelöst ist
  - Prüfung: standard · Liste der Status gegen die Urteile · manual
- [ ] Eine Tabelle der Urteile (Ticket, Urteil, Beleg) steht unter `## Comments` dieses Tickets
  - Prüfung: standard · Tabelle vollständig · manual
- [ ] Kein Produktcode geändert
  - Prüfung: standard · Diff berührt nur `.scratch/app-rahmen/issues/` · manual

## Comments

- 2026-12-20: Angelegt für später, auf Wunsch des Nutzers; vor dem Lauf des Autopiloten über app-rahmen sinnvoll. `needs-triage`, damit der Autopilot es nicht von selbst nimmt.
