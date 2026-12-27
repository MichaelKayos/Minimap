---
schema_version: 3
id: "pr-feature-diagramme-ohne-app-a6ac384"
title: "Diagramme ohne laufende App, als Kern-Erweiterung"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T17:08:22.091Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/diagramme-ohne-app"
base: "main"
worktree: ".claude/worktrees/feature-diagramme-ohne-app"
created_at: "2026-12-23T17:08:22.091Z"
updated_at: "2026-12-23T22:12:18.536Z"
github:
  number: 342
  url: "https://github.com/MichaelKayos/Minimap/pull/342"
  node_id: "PR_kwDOWAAyNc8AAAABZheWWQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "873dc57f69776fe8c0ae3409b35bb50cbe21a525"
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
    passing: 29
    failing: 0
    pending: 0
    skipped: 11
    failing_names: []
  additions: 5509
  deletions: 30
  changed_files: 96
  commits: 15
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T17:09:25Z"
  updated_at: "2026-12-23T21:51:25Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T22:12:18.536Z"
---

# Diagramme ohne laufende App, als Kern-Erweiterung

`pr-feature-diagramme-ohne-app-a6ac384` · [#342](https://github.com/MichaelKayos/Minimap/pull/342) · Stufe: in-review

## Worum es geht

Wer ein unbekanntes Projekt klont, lässt es sich von seinem Agenten in Bildern erklären, vom Systemkontext bis zum einzelnen Ablauf. Minimap läuft dabei nicht, das Projekt wird weder installiert noch gebaut; nötig ist nur Node. In Minimap öffnet sich dieselbe Diagrammdatei als Story zum Blättern; das macht eine Kern-Erweiterung, die sich abschalten lässt.

## Tickets

- `.scratch/agent-driven-interactions/issues/69-clickdummy-systemkontext.md`: erledigt, Layout vom Nutzer angenommen
- `.scratch/agent-driven-interactions/issues/70-diagrammtypen-und-bilder.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/71-skill-explain-system.md`: Nachprüfen
- `.scratch/agent-driven-interactions/issues/74-diagramme-als-kern-erweiterung.md`: Nachprüfen

## Änderungen

- `src/shared/diagrams/`: Diagrammdatei, Typen `c4` (sieben Sichten auf ein Modell) und `mermaid`, Bild mit Fokus, Story-Seite. Ein neuer Typ ist eine Datei und eine Zeile (`docs/howto/neuer-diagrammtyp.md`).
- Kern-Erweiterung `diagrams`: Dateien auf `.diagrams.json` zeigen im Feld ihre Story, Belege öffnen ihre Stelle. Der Zeichner liegt außerhalb der Erweiterung, damit er ohne App läuft.
- `scripts/diagrams/` und Skill `explain-system` mit eingechecktem Bündel `diagrams.mjs`: `types`, `docs`, `check`, `render`, `story`. Ein Test vergleicht Bündel und Quelltext.
- Belege im C4-Modell dürfen überall im Projekt liegen, nicht nur unter `src/`, auch beim Baustein `architecture` in der App (Entscheidung 5 in `.scratch/agent-driven-interactions/specs/diagramme-ohne-app.md`).
- Beispielstory `docs/diagramme/minimap.diagrams.json`

## Prüfung

Stand 873dc57f6, nach dem Merge von `main`; danach nur Tickets und PR-Akte.

- [ ] `npm run check:fast`: Typen und oxlint grün, 31548 Unit-Tests grün, 5 am Zeitlimit gescheitert. Vier davon sind allein grün, `plugin-area.test.ts` scheitert auf dem ausgelasteten Rechner auch auf `main`. In der CI sind alle grün.
- [ ] `node tests/e2e/run.mjs --affected`: wählt die ganze Suite, sie lief in der CI grün. Lokal nur der Kern, 32 von 34 grün: `ordner-oeffnen` ist allein grün, `datei-ansehen` scheitert an der gesperrten Zwischenablage von Windows.
- [x] `npm run quality:change`
- [x] `CI grün` auf 873dc57f6 (Linux)
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt; Ticket 69 ist schon erledigt statt in der Prüfspalte

Neue E2E-Journey „Ein Diagramm als Story lesen“ (Job 04); ohne den Sprung zur Zeile scheitert sie.

## Von Hand prüfen

- `node .claude/skills/explain-system/diagrams.mjs story docs/diagramme/minimap.diagrams.json --out dist/diagramme`, dann `dist/diagramme/index.html` öffnen
- In der App `docs/diagramme/minimap.diagrams.json` öffnen, blättern, unter „Belege“ eine Stelle öffnen
- Beides unter macOS

## Offen

- Skill in andere Projekte bringen (agent-driven-interactions/72)
- Baustein `architecture` und Export zeichnen noch im alten Layout (agent-driven-interactions/73)
- PNG nur unter Windows mit Edge ausprobiert

## Kommentare
