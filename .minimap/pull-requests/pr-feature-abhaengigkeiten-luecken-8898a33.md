---
schema_version: 3
id: "pr-feature-abhaengigkeiten-luecken-8898a33"
title: "Funde von npm audit abbauen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T13:17:50.810Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/abhaengigkeiten-luecken"
base: "main"
worktree: ".claude/worktrees/feature-abhaengigkeiten-luecken"
created_at: "2026-12-23T13:17:50.810Z"
updated_at: "2026-12-23T13:18:10.521Z"
github:
  number: 339
  url: "https://github.com/MichaelKayos/Minimap/pull/339"
  node_id: "PR_kwDOWAAyNc8AAAABZc4gLA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "44f0f0309795b459c6c0fde5950206a38af67982"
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
    pending: 3
    skipped: 14
    failing_names: []
  additions: 105
  deletions: 204
  changed_files: 6
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T13:18:06Z"
  updated_at: "2026-12-23T13:18:09Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T13:18:10.521Z"
---

# Funde von npm audit abbauen

`pr-feature-abhaengigkeiten-luecken-8898a33` · [#339](https://github.com/MichaelKayos/Minimap/pull/339) · Stufe: in-review

## Worum es geht

`npm audit` meldete 16 Funde, jetzt sind es 9, und in der ausgelieferten App keiner mehr. Die übrigen stecken in electron-builder und TypeDoc und sind begründet.

## Tickets

- `.scratch/security/issues/11-npm-audit-funde-abbauen.md`: gebaut, in der Prüfspalte

## Änderungen

- `hono` 4.13.23 → 4.13.27 (über `@modelcontextprotocol/sdk`)
- Neue `overrides`: `minimatch` 11 für Stryker, `@typescript-eslint/utils` 8.74 für `eslint-plugin-tsdoc`, `semver` 7.8.6 für `app-builder-lib`
- Kein neues Paket, elf Einträge der Lockdatei fallen weg
- `docs/abhaengigkeiten-aktualisieren.md`: Tabelle der offenen Funde mit Grund und Bedingung; Nachtrag in ADR 0013

## Prüfung

- [ ] `npm run check:fast`: nicht gelaufen, keine Änderung unter `src/`; gezielte Tests bestanden (`code-doku`, `doc-kommentare`, `abhaengigkeiten-exakt`, MCP-Tests der Adapter)
- [ ] `node tests/e2e/run.mjs --affected`: lokal nicht gelaufen, siehe CI
- [ ] `npm run quality:change`: lokal nicht gelaufen, siehe CI
- [x] `npm run build:win`: Exit 0
- [ ] `CI grün` auf dem letzten Commit: siehe Checks

## Von Hand prüfen

- Der nächste Paketbau unter macOS

## Offen

- `plist` 3.1.0 (7 Funde): die betroffene Funktion fehlt in dieser Fassung, ein Override bricht electron-builder
- `minimatch` 10 in TypeDoc (2 Funde): TypeDoc bricht mit 11
- Stryker: Der Probelauf lief in die Frist des ersten Testlaufs; ob schon vorher, ist nicht geprüft

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-abhaengigkeiten-luecken-8898a33 -->

## Kommentare
