---
schema_version: 3
id: "pr-feature-whiteboards-bibliothek-d1f90b5"
title: "Whiteboards: Kachelaktionen, Vorlagen ordnen und Bedienung im Editor"
stage: "refinement"
claim:
  status: "claimed"
  since: "2026-12-25T13:38:27.129Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/whiteboards-bibliothek-und-editor"
base: "main"
worktree: ".claude/worktrees/whiteboards"
created_at: "2026-12-25T13:38:27.129Z"
updated_at: "2026-12-25T13:45:57.752Z"
github:
  number: 379
  url: "https://github.com/MichaelKayos/Minimap/pull/379"
  node_id: "PR_kwDOWAAyNc8AAAABaIW4NQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:refinement"
  milestone: null
  head_sha: "bf3e64954db22a8edc73244de7ece828a80a4588"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 0
    failing: 0
    pending: 1
    skipped: 1
    failing_names: []
  additions: 164
  deletions: 1
  changed_files: 10
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-25T13:45:54Z"
  updated_at: "2026-12-25T13:45:57Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T13:45:57.752Z"
---

# Whiteboards: Kachelaktionen, Vorlagen ordnen und Bedienung im Editor

`pr-feature-whiteboards-bibliothek-d1f90b5` · [#379](https://github.com/MichaelKayos/Minimap/pull/379) · Stufe: refinement

## Worum es geht

**Was:** Whiteboards lassen sich direkt an der Kachel bearbeiten, duplizieren und archivieren, Vorlagen nach Gruppen, Labels und Favoriten ordnen. Im Editor kommen Auswahlrahmen, ein Menü an jedem Element, eine Formpalette mit Hilfslinien und Griffe zum Ändern der Größe dazu.

**Nutzen:** Heute sammeln sich alte Boards und Vorlagen in einer langen Liste, und im Editor muss man vieles einzeln anfassen. Danach findet man die passende Vorlage schnell wieder und ordnet mehrere Karten in einem Zug.

**Outcome:** Annahme: Mehr Skizzen werden im Editor ausgearbeitet. Zu erkennen daran, dass Boards nach dem Anlegen weiter bearbeitet und Vorlagen mehrfach verwendet werden.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/whiteboard-vorlagen/issues/05-organisation.md` · offen, Zwischenstand vorhanden
- `.scratch/whiteboard-vorlagen/issues/06-favoriten.md` · offen
- `.scratch/whiteboards/issues/10-kachelaktionen.md` · offen
- `.scratch/whiteboard-canvas/issues/18-bedienung.md` · offen, Zwischenstand vorhanden
- `.scratch/whiteboard-canvas/issues/20-formpalette.md` · offen
- `.scratch/whiteboard-canvas/issues/19-schnellaktionen.md` · offen
- `.scratch/whiteboard-canvas/issues/21-groesse.md` · offen

Erster Schritt: `whiteboard-vorlagen/05` und `whiteboard-canvas/18` nebeneinander, beide aus ihrem Zwischenstand vom 18. Dezember.

## Von Hand prüfen

Noch nichts gebaut.

## Offen

- Sechs Vorgänger aus #79 sind in `main`, warten aber noch auf die Abnahme: `whiteboards/05`, `07`, `08`, `whiteboard-canvas/03`, `whiteboard-vorlagen/01`, `02`.
- „Beziehung“ an Verbindungen bleibt deaktiviert, bis `whiteboard-canvas/11` sie baut.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Umfang, Reihenfolge und Nachweis: `.scratch/whiteboards/specs/bibliothek-und-editor.md`.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-whiteboards-bibliothek-d1f90b5 -->

## Kommentare
