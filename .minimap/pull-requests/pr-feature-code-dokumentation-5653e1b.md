---
schema_version: 3
id: "pr-feature-code-dokumentation-5653e1b"
title: "Code-Dokumentation aus dem Quelltext"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T10:40:04.063Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/code-dokumentation"
base: "main"
worktree: ".claude/worktrees/feature-code-dokumentation"
created_at: "2026-12-23T10:40:04.063Z"
updated_at: "2026-12-23T11:29:22.728Z"
github:
  number: 337
  url: "https://github.com/MichaelKayos/Minimap/pull/337"
  node_id: "PR_kwDOWAAyNc8AAAABZZ8Odw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "dbc3e83f0846dc701e3bd9ebecb96e9ee8e60e48"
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
    passing: 26
    failing: 0
    pending: 1
    skipped: 17
    failing_names: []
  additions: 2422
  deletions: 48
  changed_files: 61
  commits: 6
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T10:41:27Z"
  updated_at: "2026-12-23T11:29:20Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T11:29:22.728Z"
---

# Code-Dokumentation aus dem Quelltext

`pr-feature-code-dokumentation-5653e1b` · [#337](https://github.com/MichaelKayos/Minimap/pull/337) · Stufe: in-review

## Worum es geht

Die Doc-Kommentare unter `src/` und die Dokumente unter `docs/` werden zu einer durchsuchbaren Website. Sie wird nur erzeugt und liegt nie im Repository. Agenten schlagen dieselben Kommentare ohne Bau im Terminal nach. ESLint prüft, dass die Kommentare gültiges TSDoc sind.

## Tickets

- `.scratch/infrastructure/issues/39-code-dokumentation.md`: gebaut, in der Prüfspalte

## Änderungen

- `scripts/code-doku/`: Plugin, Links und Theme für TypeDoc; `npm run code-doku [-- <ordner>]` schreibt nach `dist/code-doku/` und endet bei einem Link ins Leere mit Exit 1
- `npm run code-doku:suche -- <symbol|datei|ordner>`: Signatur, Kommentar und Fundstelle direkt aus dem Quelltext
- `eslint.config.js`: `tsdoc/syntax` für `src/`; die 69 Verstöße sind behoben, nur Kommentartext
- `tests/lint/doc-kommentare.test.ts`: Ports, Verträge und Einstiege brauchen einen Kommentar; 45 Altfälle in einer Liste, die nur schrumpfen darf
- `.github/workflows/code-doku.yml`: baut die Seiten und legt sie als Artefakt ab, nicht Teil von „CI grün“
- Rezept `docs/howto/code-dokumentieren.md`, Entscheidung `docs/adr/0051-code-dokumentation-aus-dem-quelltext.md`, Befehle in `AGENTS.md`
- Zwei tote Links in `docs/howto/architektur-einstieg.md` und einer in ADR 0024 korrigiert

## Prüfung

- [ ] `npm run check:fast`: lokal scheiterten 11 Tests unter Last; einzeln wiederholt bestanden alle bis auf `outside-scan.test.ts` (Frist 5 s), der in der CI besteht
- [ ] `node tests/e2e/run.mjs --affected`: lokal nicht gelaufen; E2E (Linux) in der CI bestanden (dbc3e83f0)
- [x] `npm run quality:change` (dbc3e83f0)
- [x] Workflow „Code-Dokumentation“ (dbc3e83f0)
- [ ] `CI grün` auf dem letzten Commit: siehe Checks

## Von Hand prüfen

- `npm run code-doku`, dann `dist/code-doku/index.html` öffnen: Startseite, Suche, ein Modul, eine Komponente, eine ADR

## Offen

- Die Seiten werden vorerst nicht veröffentlicht, sie sind ein Artefakt der CI
- 45 Module an den Grenzen haben noch keinen Kommentar (Liste in `doc-kommentare.test.ts`)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-code-dokumentation-5653e1b -->

## Kommentare
