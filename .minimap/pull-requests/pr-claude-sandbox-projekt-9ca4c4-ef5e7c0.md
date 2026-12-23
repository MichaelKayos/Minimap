---
schema_version: 3
id: "pr-claude-sandbox-projekt-9ca4c4-ef5e7c0"
title: "Sandbox-Projekt: Spec, Tickets, ADR 0039 und Clickdummy"
stage: "refinement"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/sandbox-projekt-9ca4c4"
base: "main"
worktree: null
created_at: "2026-12-20T07:57:16Z"
updated_at: "2026-12-21T08:06:34.086Z"
github:
  number: 278
  url: "https://github.com/MichaelKayos/Minimap/pull/278"
  node_id: "PR_kwDOWAAyNc8AAAABYalkTQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees: []
  labels:
    - "stage:refinement"
  milestone: null
  head_sha: "512b49b2d23f6f315e608d1f5cacb988a4ffd880"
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
  additions: 1080
  deletions: 0
  changed_files: 21
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T07:57:16Z"
  updated_at: "2026-12-21T08:06:32Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T08:06:34.086Z"
---

# Sandbox-Projekt: Spec, Tickets, ADR 0039 und Clickdummy

`pr-claude-sandbox-projekt-9ca4c4-ef5e7c0` · [#278](https://github.com/MichaelKayos/Minimap/pull/278) · Stufe: refinement

## Was

Entwurf des Bereichs **Sandbox-Projekt** (nur Planung, kein Produktcode): ein eingerichtetes Wegwerf-Projekt, das Minimap auf Klick anlegt und beim Beenden löscht.

- Spec: `.scratch/sandbox-projekt/spec.md`, Entscheidungen 1–25 in `specs/sandbox-projekt.md`
- Tickets 01–09: 01 (Clickdummy) geschlossen, 02–06, 08, 09 auf `ready-for-agent` für den Autopilot, 07 (Beispielprojekt) `needs-info`
- ADR 0039: Sandboxes liegen im eigenen Sandbox-Ordner von Minimap (nicht im Temp-Ordner), gelöscht wird nur mit Markierung, ohne Verknüpfungen zu folgen und nie bei fremdem Schreiber; Daten der Anbieter bleiben unberührt (ADR 0028)
- Glossar: Sandbox-Projekt, Sandbox-Ordner, Verwaist
- Clickdummy `.scratch/sandbox-projekt/prototype/start-und-beenden/` (Startseite, verwaiste Sandbox, Rückfrage beim Beenden)

## Hinweise

- ADR-Nummer 0039: 0033–0038 sind auf anderen Zweigen vergeben; beim Mergen prüfen.
- `ENVIRONMENT.md` kommt über die Einrichtung (PR #275), 02 wartet nicht darauf.
- Geprüft: Clickdummy durchgeklickt (alle Zustände, 700 px, Englisch), `vitest --project clickdummy` grün, Typecheck ohne Fehler in den neuen Dateien.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben
