---
schema_version: 3
id: "pr-feature-ueberblick-behalten-503abc0"
title: "Überblick behalten: Stand, Roadmap und Erklärdokumente mit keep-overview"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-24T10:16:58.796Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/ueberblick-behalten"
base: "main"
worktree: ".claude/worktrees/feature-ueberblick-behalten"
created_at: "2026-12-24T10:16:58.796Z"
updated_at: "2026-12-24T16:35:19.269Z"
github:
  number: 359
  url: "https://github.com/MichaelKayos/Minimap/pull/359"
  node_id: "PR_kwDOWAAyNc8AAAABZyBaTA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "f770e8d1756fbc3962e9ad23abbc7ae58f638494"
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
    passing: 16
    failing: 1
    pending: 1
    skipped: 5
    failing_names:
      - "Coverage und fallow (Linux)"
  additions: 1966
  deletions: 2
  changed_files: 28
  commits: 17
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T10:31:56Z"
  updated_at: "2026-12-24T16:34:49Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T16:35:19.269Z"
---

# Überblick behalten: Stand, Roadmap und Erklärdokumente mit keep-overview

`pr-feature-ueberblick-behalten-503abc0` · [#359](https://github.com/MichaelKayos/Minimap/pull/359) · Stufe: in-development

## Worum es geht

Wer den Überblick verloren hat, bekommt ihn mit einer Frage zurück. `npm run ueberblick` berechnet, wo das Projekt steht, was neu ist und was auf den Nutzer wartet. Der Skill `keep-overview` erklärt es in einfachen Worten, stellt höchstens drei Fragen und hält die Antworten in einer Roadmap fest.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/projektkarte/issues/10-kommando-ueberblick.md`: Nachprüfen
- `.scratch/projektkarte/issues/11-roadmap-und-themen.md`: Nachprüfen
- `.scratch/projektkarte/issues/12-skill-keep-overview.md`: Nachprüfen, Kriterium 4 offen
- `.scratch/projektkarte/issues/13-roadmap-in-der-app.md`: neu, wartet
- `.scratch/projektkarte/issues/14-sammelabnahme.md`: neu
- `.scratch/projektkarte/issues/15-ueberblick-genauer-zuordnen.md`: neu

## Änderungen

- `scripts/ueberblick/`, `scripts/dev/ueberblick.mjs`: das Kommando, nur lesend
- `PULL_REQUEST_TEMPLATE.md`, `start-pr`, `update-pr`, `continue-pr`: Zeile „Vorhaben“ und der Überblick in einer Zeile
- `docs/ueberblick/`: Einstieg, Roadmap (sechs Einträge entschieden am 24.12.2026), erstes Thema, Rückblick auf Woche 51
- `.claude/skills/keep-overview/`: der Skill
- Plan und Entscheidungen: `.scratch/projektkarte/specs/ueberblick-behalten.md`

Baut auf [PR 353](https://github.com/MichaelKayos/Minimap/pull/353) auf (`eli5` und dessen Bilder).

## Prüfung

- [x] `npm run check:push` auf `7e03cb1e6`
- [x] Skill zweimal mit einem Agenten ohne Vorwissen erprobt, Kritik eingebaut
- [ ] `npm run check:fast`: oxlint grün, ein Typfehler im Test danach behoben; auf dem ausgelasteten Rechner scheiterten 3 von 3390 Testdateien, die erkennbaren Ursachen sind Zeitüberschreitungen. Es gilt die CI.
- [ ] `npm run quality:change`: für den letzten Stand nicht gelaufen (zuletzt ohne neuen Befund auf `a7746eb23`)
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- Die Roadmap: Stimmt bei jedem Vorhaben das „Fertig, wenn“?

## Offen

- Kein bisheriger Pull Request nennt ein Vorhaben. Bis sie es tun, zählen fast alle als neben der Roadmap.
- Ticket 12, Kriterium 4: Der Agent las in der Erprobung 44 Beschreibungen einzeln. Das Kommando liefert sie jetzt mit, erneut erprobt ist das nicht.
- Ob der Satz „Ich habe den Überblick verloren“ den Skill von selbst auslöst, ist nicht geprüft.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-ueberblick-behalten-503abc0 -->

## Kommentare
