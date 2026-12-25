---
schema_version: 3
id: "pr-feature-wertstrom-73e0668"
title: "Wertstrom: von der Idee bis zur bewerteten Wirkung"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-22T20:26:36.495Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/wertstrom"
base: "main"
worktree: ".claude/worktrees/feature-wertstrom"
created_at: "2026-12-22T20:26:36.495Z"
updated_at: "2026-12-22T21:24:58.048Z"
github:
  number: 330
  url: "https://github.com/MichaelKayos/Minimap/pull/330"
  node_id: "PR_kwDOWAAyNc8AAAABZNAj6w"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "33d34103087b46cb36818194880d5712622ccba4"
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
    passing: 22
    failing: 2
    pending: 0
    skipped: 23
    failing_names:
      - "Coverage und fallow (Linux)"
      - "CI grün"
  additions: 3004
  deletions: 4
  changed_files: 67
  commits: 9
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T20:56:18Z"
  updated_at: "2026-12-22T20:56:21Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T21:24:58.048Z"
---

# Wertstrom: von der Idee bis zur bewerteten Wirkung

`pr-feature-wertstrom-73e0668` · [#330](https://github.com/MichaelKayos/Minimap/pull/330) · Stufe: in-development

<!-- minimap-pr: pr-feature-wertstrom-73e0668 -->

## Worum es geht

Der Wertstrom führt Arbeit von der Idee bis zur bewerteten Wirkung beim Nutzer. Ein Hauptworkflow verbindet sieben einzeln startbare Phasen mit elf Gates. Jeder Schritt ruft einen Skill, der auch allein läuft. Bisher deckten Workflows und Skills vor allem Umsetzung und Pull Request ab. Am Verhalten der App ändert sich nichts.

## Tickets

- `.scratch/workflows/issues/62-wertstrom.md`: gebaut, ein Kriterium offen (Lauf mit echten Agenten)
- `.scratch/workflows/issues/63` bis `69`, `.scratch/projektkarte/issues/09`: neue Tickets zu Produktlücken, offen

## Änderungen

- `.minimap/workflows/wertstrom*.bpmn`: acht Entwürfe und ihre veröffentlichte Fassung 1.0.0
- `.claude/skills/`: 15 neue Skills mit Vertrag, vorhandene unverändert
- `docs/wertstrom.md`, `docs/wertstrom/`: Bedienung, Schritte, Skills, Gates, Artefakte, Kennzahlen, Validierung, Produktlücken
- `npm run wertstrom:spur`: prüft Anforderungen, Tickets, Belege und Gates eines Plans, nur lesend
- `docs/agents/issue-tracker.md`: ein abgehaktes Kriterium bekommt seine Zeile `Beleg:`
- `AGENTS.md`, `GLOSSARY.md`: Einstieg, Begriffe „Wertstrom“ und „Gate“
- `vitest.config.ts`: zwei Tests mit vielen Dateizugriffen laufen in `node-io`

Entscheidungen 1 bis 5: `.scratch/workflows/specs/wertstrom.md`

## Prüfung

- [ ] `npm run check:fast`: Typen und oxlint liefen im vollen Lauf vor dem Merge von main grün, dazu gezielt 194 Tests danach; den Rest prüft die CI
- [ ] `node tests/e2e/run.mjs --affected`: lokal nicht gelaufen, keine Oberfläche geändert; prüft die CI
- [x] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

Drei unabhängige Prüfungen durch Agenten ohne Vorwissen und eine Nachprüfung: Befunde behoben oder als Lücke vermerkt (`docs/wertstrom/validierung.md`).

## Von Hand prüfen

- Eine Phase mit einem kleinen Ticket und echten Agenten durchlaufen, am einfachsten „Wertstrom: Lieferung“ mit dem Profil `fast`

## Offen

- Noch kein Lauf mit echten Agenten. Die acht Szenarien liefen mit gestellten Antworten durch die echte Ablaufsteuerung.
- Vor dem ersten Start des Hauptworkflows muss jede Phase einmal selbst gestartet und freigegeben worden sein (workflows/64).
- Der Hauptlauf löst sich von seiner Phase nach einem Neustart der App oder einem blockierten Schritt und braucht dann einen Abgleich von Hand (workflows/66).
- `autopilot.bpmn` startet in der App nicht. Das bestand schon vorher (workflows/67).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare

- 2026-12-23 · Luis85 · Retro: docs/retros/pr-feature-wertstrom-73e0668.md
