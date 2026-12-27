---
schema_version: 3
id: "pr-claude-projekt-minimap-b96b56-362b143"
title: "Projektkarte: Spec, Clickdummy, Tickets 02–08, ADR 0036"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/projekt-minimap-b96b56"
base: "main"
worktree: null
created_at: "2026-12-20T06:22:36Z"
updated_at: "2026-12-21T08:06:51.349Z"
github:
  number: 268
  url: "https://github.com/MichaelKayos/Minimap/pull/268"
  node_id: "PR_kwDOWAAyNc8AAAABYZ8YIQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "2058a44da961e4dfa87b7bf790b9a524e51bf564"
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
    passing: 11
    failing: 0
    pending: 0
    skipped: 16
    failing_names: []
  additions: 2485
  deletions: 0
  changed_files: 25
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T06:22:36Z"
  updated_at: "2026-12-21T08:06:49Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:06:51.349Z"
---

# Projektkarte: Spec, Clickdummy, Tickets 02–08, ADR 0036

`pr-claude-projekt-minimap-b96b56-362b143` · [#268](https://github.com/MichaelKayos/Minimap/pull/268) · Stufe: refinement

## Worum es geht

Entwurf der **Projektkarte**: eine Karte des Projekts von der Idee bis zur Produktion (Idee → Feature → Ticket → Session → Worktree → Pull Request), mit Anbieter je Session (Claude Code, Codex, Gemini, Ollama). Nur Entwurf, kein Produktcode.

## Inhalt

- `.scratch/projektkarte/spec.md`: Entscheidungen 1–26 aus Grilling, Clickdummy und Critique.
- `.scratch/projektkarte/prototype/projektkarte/`: Clickdummy auf der Werkbank (`npm run clickdummy -- projektkarte/projektkarte`), Zoom *Weit | Nah*, Liste, Übersicht der Karte, Details.
- `.scratch/projektkarte/research/`: Recherche und Critique Runde 1 mit Vorher/Nachher.
- `.scratch/projektkarte/issues/`: 01 (Prototyp, erledigt), 02–08 `ready-for-agent` für den Autopilot.
- `docs/adr/0036-ideen-und-pull-requests-in-markdown.md`: Ideen als Dateien unter `.scratch/ideen/`, alle anderen Kanten abgeleitet.
- `GLOSSARY.md`: **Idee**, **Projektkarte**.

## Reihenfolge für den Autopilot

02 → 03, 07 → 04, 08 → 05, 06. Manuell bleiben die Abnahme von 04 und die Screenreader-Prüfung von 04 und 05 (unter `## Comments`).

## Prüfung

`vue-tsc -p tsconfig.web.json` ohne Fehler im Clickdummy, `npm run clickdummy:build` grün, impeccable-Detector ohne Befund im Quelltext. Nach den letzten kleinen CSS- und Textänderungen nicht erneut typgeprüft; die CI zeigt es.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
