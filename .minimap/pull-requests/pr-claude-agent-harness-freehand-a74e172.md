---
schema_version: 3
id: "pr-claude-agent-harness-freehand-a74e172"
title: "Epic Agent Harness mit Bereichen und Tickets"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/agent-harness-freehand-b64312"
base: "main"
worktree: null
created_at: "2026-12-18T08:45:21Z"
updated_at: "2026-12-21T08:07:39.327Z"
github:
  number: 115
  url: "https://github.com/MichaelKayos/Minimap/pull/115"
  node_id: "PR_kwDOWAAyNc8AAAABX-TRSQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "4e0dd469a4cbaa1cbc97fce7e49cd933896f9bdd"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 13
    failing: 0
    pending: 0
    skipped: 18
    failing_names: []
  additions: 3485
  deletions: 15
  changed_files: 63
  commits: 21
  comments: 1
  closing_issues: []
  created_at: "2026-12-18T08:45:21Z"
  updated_at: "2026-12-21T08:07:37Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:07:39.327Z"
---

# Epic Agent Harness mit Bereichen und Tickets

`pr-claude-agent-harness-freehand-a74e172` · [#115](https://github.com/MichaelKayos/Minimap/pull/115) · Stufe: refinement

## Summary

Neues Epic **Agent Harness**: Minimap trägt den Harness der Agenten rund um die Schleifen der Anbieter. Nur Specs und Tickets, kein Code.

```diff
 .minimap/workflow.json
+  epic agent-harness
 .scratch/
+├── agent-harness/          # Grundsätze, Ebenen T/N/M/H, Zuständigkeit je Anliegen, Tickets 01–07
+│   └── research/freehand/  # was Minimap von FreeHand übernehmen kann
+├── agentenwerkzeuge/       # Werkzeuge, die Agenten bauen und teilen (01 Spike, 02 Grilling, 03 Register)
+├── laufgrenzen/            # Grenzen für unbeaufsichtigte Läufe, Zugangsdaten-Filter, Laufausgänge zählen
+├── harness-evaluation/     # Prüfstand, laut Recherche später
 ├── always-on-agents/spec.md   # epic → agent-harness; Q28 für unbeaufsichtigte Läufe wieder offen
 └── session-templates/issues/
+    └── 13-knappe-vorlage-fuer-eigene-setups.md   # FreeHand-artige Vorlage, wählbar, nie Standard
```

Grundlage ist eine Feature-Discovery-Recherche (ITER-01, sieben Perspektiven, kritisches Review in zwei Runden). Empfehlung: **umformen, Zuversicht niedrig**. Je Anliegen ein zuständiger Bereich statt eines eigenen Harness-Layers. Zuerst Grenzen für unbeaufsichtigte Läufe und ein Filter für geerbte Zugangsdaten, Werkzeuge von Agenten nur deklarativ. Laufereignisse, Prüfstand und Wahl per Verhaltensbaum kommen später. Das Dossier liegt lokal unter `docs/research/` und ist nicht versioniert.

Alle Tickets sind `needs-triage`. Schnitt und Prüftiefen sind Vorschläge.

## Evidence

- **Before:** kein Epic; Harness-Anliegen verteilt auf rund zehn Bereiche, Laufgrenzen dreifach gefragt (laufgrenzen/01, workflows/14, agents-actors-and-personas/48).
  **After:** `.minimap/workflow.json` parst; alle relativen Links der neuen und geänderten Specs und Tickets lösen auf; die Zuständigkeitstabelle in `agent-harness/spec.md` nennt je Anliegen einen Bereich, laufgrenzen verweist auf die vorhandenen Budgetmodelle statt ein viertes festzulegen.

## Merge Danger

**Door:** two-way

Nur Markdown und ein neuer Eintrag in `.minimap/workflow.json`. `always-on-agents` wechselt vom Epic `agentic-development` zu `agent-harness`; Q28 ist dort als wieder offen markiert.

**Blast Radius:** Board

Der Autopilot-Bereich erscheint unter dem neuen Epic. Offene Punkte: `always-on-agents/07` und `workflows/14` sind freigegeben, stehen aber noch auf `ready-for-agent`; nicht geändert.

## Bezug zu #280 (Agenten-Zugriff)

Damit nichts doppelt gebaut wird, ist je Anliegen ein Besitzer festgehalten (Zeilen „Bezug“/„Abgrenzung“ in den Tickets, Gegenstück in `.scratch/agenten-zugriff/spec.md` von #280):

| Anliegen | Besitzer | Anderer Teil |
| --- | --- | --- |
| Werkzeuge in nativen Claude-Sessions, `--safe-mode` | agentenwerkzeuge/04 hier | #280 (agenten-zugriff/11) gibt `minimap` über `--mcp-config` und wartet auf 04: Spike 01 zeigt, dass `--safe-mode` den Server weglässt |
| Register der Werkzeuge | #280 (ADR 0034, Katalog der Agenten-API) für Minimaps eigene | agentenwerkzeuge/03 nur für gebaute und fremde |
| Recht eines Werkzeugs | agentenwerkzeuge/02 | rechnet mit der Stufe des Aufrufers aus #280 |
| Verhaltensmodell, H2 | agent-harness H2 hier | #280 schlägt in M4 eine Erweiterung vor, Entscheidung in aap/69 |
| Umgebung gestarteter Sessions | security/11 | #280 trägt `MINIMAP_AGENT_TOKEN`, `MINIMAP_CLIENT_TOKEN`, `MINIMAP_AGENT_DOOR` in `ENV_HANDOFFS` ein |
| Identität | aap/68 | `Caller` aus #280 ist ein gebauter Verbraucher |
| „Harness“ | dieser PR (das Ganze) | #280 nennt sein Modul `agents/thought` |


🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben

## Kommentare auf GitHub

- 2026-12-19 · Luis85 · Hinweis aus dem Bereich `ollama-integration` (Draft-PR #126) für das Grilling agent-harness/01: ([Link](https://github.com/MichaelKayos/Minimap/pull/115#issuecomment-7862609261))
