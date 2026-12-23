---
schema_version: 3
id: "pr-claude-workflows-als-skills-0539178"
title: "workflows: Workflows als Skills (Plan, ADR 0035, Tickets) und Clickdummy mit Projekt-Skills"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-20T09:37:50.906Z"
  pending_assignees:
    - "Luis85"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/workflows-als-skills-6e7bc2"
base: "main"
worktree: ".claude/worktrees/agent-harness-freehand-b64312"
created_at: "2026-12-20T07:29:32Z"
updated_at: "2026-12-21T10:24:21.533Z"
github:
  number: 276
  url: "https://github.com/MichaelKayos/Minimap/pull/276"
  node_id: "PR_kwDOWAAyNc8AAAABYaZELg"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:in-review"
    - "ready-for-feedback"
  milestone: null
  head_sha: "177cff77ea196626cefe9fac30dbdac0e3ca137c"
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
    pending: 2
    skipped: 9
    failing_names: []
  additions: 20539
  deletions: 239
  changed_files: 259
  commits: 100
  comments: 1
  closing_issues: []
  created_at: "2026-12-20T07:29:32Z"
  updated_at: "2026-12-21T10:24:19Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T10:24:21.533Z"
---

# workflows: Workflows als Skills (Plan, ADR 0035, Tickets) und Clickdummy mit Projekt-Skills

`pr-claude-workflows-als-skills-0539178` · [#276](https://github.com/MichaelKayos/Minimap/pull/276) · Stufe: in-review

## Worum es geht

Das Feature „Workflows als Skills“: Eine veröffentlichte Fassung wird zu einem anbieterneutralen Skill-Ordner (`SKILL.md` und `references/`), vor dem Schreiben geprüft und nur nach Diff und Klick unter `.claude/skills/` (Claude Code) und `.agents/skills/` (Codex, Gemini und weitere) geschrieben; Zustand als Wort in der Bibliothek, Entfernen nur eigener Ordner (ADR 0035). Dazu der Skill `minimap-tickets` in „Projekt einrichten …“ und das Werkzeug für PRs: Stufen, lokal zuerst angelegte PRs mit Datensatz, Worktrees je PR und der PR- und Autopilot-Ablauf als Projekt-Workflows.

## Tickets

- `.scratch/workflows/issues/29-skill-aus-veroeffentlichter-fassung.md`: gebaut, Nachprüfen
- `.scratch/workflows/issues/30-skill-pruefen-vor-dem-schreiben.md`: gebaut, Nachprüfen
- `.scratch/workflows/issues/31-skill-ordner-schreiben-und-zustaende.md`: gebaut, Nachprüfen
- `.scratch/workflows/issues/32-als-skill-speichern-in-der-bibliothek.md`: gebaut, Nachprüfen
- `.scratch/workflows/issues/34-vorlage-projekt-aufsetzen.md`: gebaut, Nachprüfen
- `.scratch/workflows/issues/35-doku-und-zusage-fuer-skills.md`: gebaut, Nachprüfen
- `.scratch/setup-onboarding/issues/07-standard-skill-minimap-tickets.md`: gebaut, Nachprüfen
- `.scratch/workflows/issues/33-mit-minimap-berichten.md`: nicht in diesem PR, eigener PR #297 (blockiert durch #280 und diesen PR)
- `.scratch/workflows/issues/36-evals-fuer-workflow-skills.md`: nicht in diesem PR, zurückgestellt (S19)
- workflows/37–50: Editor-Bedarf aus dem Review des Clickdummys, `needs-triage`

## Änderungen

- **Plan und Entscheidungen:** `.scratch/workflows/specs/workflows-als-skills.md` (S1–S23), ADR 0035; Nachtrag in ADR 0028, Zusage in `PRODUCT.md`, Abschnitt „Als Skill speichern“ in `docs/workflows-austausch.md` (35).
- **Skill erzeugen (29):** `src/shared/workflows/skill/` (`workflowSkill`, `assembleSkill`, Fingerabdruck, Checkliste „Fertig, wenn“ mit „falls ausgeführt“ für Zweige), Katalog `workflow-skill.ts`, Fixtures `fixtures/workflows/skill/` (Vorlage gegen Drift getestet); YAML-Werte mit Anführungszeichen einfach gequotet.
- **Prüfen (30):** `checkSkill` in `check.ts`; Formfehler sperren, Hinweise nicht; Hinweise nennen Elementnamen, Platzhalter-Befehle als Hinweis.
- **Schreiben, Zustände, Entfernen (31):** `install.ts` (nicht eingerichtet, aktuell, veraltet, abweichend, fremd), `src/main/workflows/skills/` (eine Warteschlange je Projekt auch für die Einrichtung, Teilergebnis bei zurückgezogener Fassung, Name mit ID bei Namensgleichheit, Feld `lost` für Handarbeit), Vertrag `src/shared/contract/workflow-skills.ts`, Typenpaket neu erzeugt.
- **Bibliothek und Dialog (32):** `WorkflowSkillDialog`, `WorkflowSkillTarget`, `WorkflowSkillDiffs`, `WorkflowSkillList`, `WorkflowSkillLanguage`; `DiffBody` faltet gleiche Läufe (opt-in); Tastenhinweise aus `src/renderer/src/workflow/dialog-shortcut.ts`; Zeile mit „1 von 2“ und installierter Fassung, Neulesen bei Fokus.
- **Vorlage „Projekt aufsetzen“ (34)** und **Skill `minimap-tickets` in der Einrichtung (07)** als vierte Gruppe mit Zahl.
- **PR-Werkzeug:** Stufen `stage:ideation|design|refinement|in-development|in-review` (frei in beide Richtungen, Reihenfolge als Empfehlung) ersetzen `in-development` und `ready-for-review`; Datensatz Fassung 2 (`scripts/lib/pr-record.mjs`: eigene ID, Besitzer, Mitarbeitende, Stufe, Blocker, Worktree, GitHub optional); Skills `start-pr`, `stage-pr`, `block-pr`, `continue-pr`, `pr-retro` (mit `npm run pr:sitzungen`), `ready-for-feedback-pr` neben den bestehenden; `DEFINITION_OF_READY.md`, `DEFINITION_OF_DONE.md`, `PULL_REQUEST_TEMPLATE.md`, `.minimap/pr-labels.json`.
- **Projekt-Workflows:** `.minimap/workflows/pr-lebenszyklus.bpmn` (Stand von main holen, Interview, freie Wahl der Stufe) und `.minimap/workflows/autopilot.bpmn`, beide ohne Befund der Modellprüfung.
- **Worktrees:** `npm run worktree:add|list|merge|remove|tidy` mit `--pr <n>` für Teil-Branches.

## Prüfung

- [x] `npm run check:fast`: Typprüfungen (node, web, scripts), oxlint und oxfmt grün; Unit-Tests der betroffenen Bereiche 823/823 und 48/48 lokal; der volle Testschritt lief unter Last nicht durch (Zeitüberschreitungen in fremden Bereichen), die CI deckt ihn ab
- [x] `node tests/e2e/run.mjs --affected`: betroffen ist die ganze erste Stufe (wegen `.minimap/pr-labels.json`); lokal `jobs/14-ablaeufe-fuer-agenten-entwerfen` 3/3 und der Kern 33/34 (gescheitert „Ordner öffnen“ unter Last, in der CI grün); die erste Stufe lief in der CI
- [x] `npm run quality:change`: keine neuen Befunde; Gesundheit und tote Exporte in der CI grün
- [x] `CI grün` auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875))
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt; 33 und 36 sind auf Entscheidung des Nutzers aus dem Umfang genommen

Impeccable-Kritik der Skill-Oberfläche: 23/40 vor der Politur, alle 18 Befunde und die offenen P2 behoben (je Ticket unter `## Comments`).

## Von Hand prüfen

- Skill-Dialog bei 1030 px mit beiden Zielen und Diff; „Skill entfernen …“ an einem von Hand geänderten Skill zeigt die Handänderungen.
- „Projekt einrichten …“ mit und ohne Haken für `minimap-tickets`.
- `continue-pr` einmal an einem echten PR (Stand von main holen und Interview) und `pr-retro` mit Interview; beide sind nur trocken gelaufen.
- Den PR-Lebenszyklus im Editor öffnen (Bildschirmfoto fehlt, eine andere Live-App lief).

## Offen

- Den Skill `minimap-tickets` und Skills gelöschter Workflows entfernt die Oberfläche nicht (bekannte Lücke, so entschieden).
- `pr:sitzungen` liest nur Claude-Code-Sitzungen; andere Anbieter fragt `pr-retro` im Interview ab.
- Die Grilling-Übergabe setzt die Stufe `design` nur über die Zeile in `AGENTS.md` (das Grilling kommt aus einem Plugin).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Übergaben

## Kommentare auf GitHub

- 2026-12-20 · Luis85 · ## Zwischenstand zur Rückmeldung · `0c030ed10` ([Link](https://github.com/MichaelKayos/Minimap/pull/276#issuecomment-7891409794))
