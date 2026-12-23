---
schema_version: 3
id: "pr-claude-mehrere-konten-b9ebbe-d0c161f"
title: "Mehrere Konten: Recherche, Entwurf und Tickets"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/mehrere-konten-b9ebbe"
base: "main"
worktree: null
created_at: "2026-12-20T06:22:10Z"
updated_at: "2026-12-21T08:07:01.704Z"
github:
  number: 267
  url: "https://github.com/MichaelKayos/Minimap/pull/267"
  node_id: "PR_kwDOWAAyNc8AAAABYZ8Meg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "3e23a2ee7fc578dc57242e695e4cf845ca03023b"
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
  additions: 1999
  deletions: 0
  changed_files: 29
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T06:22:10Z"
  updated_at: "2026-12-21T08:06:59Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:07:01.704Z"
---

# Mehrere Konten: Recherche, Entwurf und Tickets

`pr-claude-mehrere-konten-b9ebbe-d0c161f` · [#267](https://github.com/MichaelKayos/Minimap/pull/267) · Stufe: refinement

## Mehrere Konten: Recherche, Entwurf und Tickets

Neuer Bereich `.scratch/mehrere-konten/`. Minimap soll mehrere Konten eines Anbieters verwalten und nutzen, etwa drei Claude-Abos, ein Codex-Konto und Ollama. Der PR ändert keinen Produktcode.

- **Recherche** mit Primärquellen zu Claude Code (`CLAUDE_CONFIG_DIR`), Codex (`CODEX_HOME`), Ollama und den Nutzungsbedingungen von Anthropic, OpenAI und Ollama
- **Entwurf** mit den Entscheidungen Q1 bis Q20 aus dem Grilling und R1 bis R4 aus der Übergabe, dazu Kontozuständen und den Fragen, die beim Anbieter offen sind
- **ADR 0037:** Ein Konto ist ein eigener Konfigurationsordner. Minimap schreibt nicht hinein, wechselt nie selbst das Konto und lässt die Anmeldedaten beim Anbieter.
- **Glossar:** Konfigurationsordner, Standardkonto, Kontozustand
- **13 Tickets:**
  - an den Autopilot übergeben: 02, 03, 04, 07, 09, 10, 11
  - an dich: 05 (Clickdummy), 12 (Codex-Grilling), 13 (Abnahme)
  - wartet auf den Clickdummy: 06, 08
  - mit Befund zum Agent SDK geschlossen: 01

Offen beim Anbieter: Sind mehrere private Claude-Abos derselben Person nur für mehr Kontingent zulässig? Und fällt die Anzeige des Abo-Kontingents unter die Klausel zum Agent SDK? Minimap bleibt neutral: Es rechnet Kontingente nicht zusammen, schlägt kein Konto vor und rotiert nicht.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
