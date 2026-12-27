---
schema_version: 3
id: "pr-feature-teststufen-a1ac586"
title: "Teststufen: billig im Entwurf, teurer bis zum Merge"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T14:45:59.997Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/teststufen"
base: "main"
worktree: ".claude/worktrees/feature-teststufen"
created_at: "2026-12-23T14:45:59.997Z"
updated_at: "2026-12-24T08:09:29.762Z"
github:
  number: 340
  url: "https://github.com/MichaelKayos/Minimap/pull/340"
  node_id: "PR_kwDOWAAyNc8AAAABZeuLMg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "2d3850994956f0bc7a0c1cd564ab2ca2570d1823"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "conflicting"
  merge_state: "dirty"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 10
    failing: 0
    pending: 0
    skipped: 20
    failing_names: []
  additions: 3129
  deletions: 503
  changed_files: 178
  commits: 31
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T14:51:16Z"
  updated_at: "2026-12-24T08:09:28Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T08:09:29.762Z"
---

# Teststufen: billig im Entwurf, teurer bis zum Merge

`pr-feature-teststufen-a1ac586` · [#340](https://github.com/MichaelKayos/Minimap/pull/340) · Stufe: in-review

## Worum es geht

Tests laufen jetzt in Stufen: billig, solange ein PR Entwurf ist, vollständig unter Linux, sobald er bereit ist, und nachts auf allen Systemen. Ein Push auf einen Entwurf kostete rund 90 Runner-Minuten, jetzt 6 bis 37. Lokal warten schwere Befehle aller Sessions eines Rechners aufeinander, damit sie sich nicht den Speicher nehmen.

## Tickets

Im Nachprüfen, Belege und offene Kriterien stehen in den Tickets:

- `.scratch/testarchitektur/issues/97-uebergabe-test-wackelt.md`: gebaut
- `.scratch/testarchitektur/issues/98-nachtlauf-gruen-bekommen.md`: gebaut, drei Nachtläufe offen
- `.scratch/testarchitektur/issues/99-suite-entwurf.md`: gebaut
- `.scratch/testarchitektur/issues/100-suite-doku.md`: gebaut, Kosten offen
- `.scratch/testarchitektur/issues/101-warteschlange-je-rechner.md`: gebaut, Lasttest und 8-GB-Rechner offen
- `.scratch/testarchitektur/issues/102-check-push-leicht.md`: gebaut
- `.scratch/testarchitektur/issues/103-plattform-suite.md`: gebaut
- `.scratch/testarchitektur/issues/104-suite-bereit.md`: gebaut, Kosten offen
- `.scratch/testarchitektur/issues/105-nacht-und-woche.md`: gebaut, geplante Läufe offen
- `.scratch/testarchitektur/issues/106-stryker-nachts.md`: gebaut, zweite Nacht offen
- `.scratch/testarchitektur/issues/107-pflichtpruefung.md`: nicht in diesem PR, nur der Eigentümer des Repositorys kann es einstellen

## Änderungen

- **Entwurf:** erstes Tor, Build, betroffene Unit-Tests und betroffene E2E. Das Tor heißt `Entwurf grün` und gibt keinen Merge frei.
- **Reine Doku:** nur Format und die Tests, die Doku, Tickets oder PR-Akten lesen (`scripts/quality/doku.mjs`).
- **Bereiter PR:** alles unter Linux. Windows und macOS starten nur bei Abhängigkeiten, Paketbau, nativem Code oder Terminal (`scripts/lib/ci-umfang.mjs`), sonst mit dem Label `alle-systeme`.
- **Push auf `main`:** ohne Probe „Entfernen“ und ohne Node 26; beide laufen nachts.
- **Nacht und Woche:** ein Nachtlauf (`electron-e2e.yml`), nur bei neuem Stand von `main`; sonntags Flake-Lauf und alle Unit-Tests unter Windows und macOS (`flakes.yml`).
- **Mutationstests:** nachts 90 Minuten Stryker über `src/shared` und `src/main/ports`, je Datei nur mit ihren eigenen Tests, ohne Schwelle.
- **Plattform-Suite:** `*.platform.test.ts`, eigenes Vitest-Projekt, eine Regel hält sie vollständig.
- **Lokal:** Warteschlange je Rechner (`scripts/lib/machine-queue.mjs`); `check:push` dauert knapp eine Minute, `-- --voll` prüft alles.
- **E2E:** Nach einem Neustart gilt das Fenster erst als bereit, wenn der zurückgeholte Tab vorn steht (`tests/e2e/support/nordlicht.mjs`, `tests/e2e/real/studio-entwurf.e2e.mjs`); vorher waren unter macOS drei Fälle gelegentlich rot.
- **Entscheidungen:** Plan `.scratch/testarchitektur/specs/teststufen.md`, Nachtrag in ADR 0023.

## Prüfung

- [x] `npm run check:push -- --voll`
- [x] `npm run quality:change`: kein neuer Befund
- [x] Betroffene Unit-Tests und E2E in der CI: `Entwurf grün`, Lauf 51531428905
- [x] Nachtlauf von Hand auf diesem Branch, Lauf 51531420682 auf `2d3850994`: Linux, Windows, macOS und Mutationstests grün; danach kam nur noch `main` dazu
- [ ] `CI grün` auf dem letzten Commit

`check:fast` lief zuletzt nicht für den ganzen Stand; die betroffenen Unit-Tests kommen aus der CI.

## Von Hand prüfen

- Nach dem Merge: der erste geplante Nachtlauf (20:23 UTC) und der Wochenlauf am Sonntag

## Offen

- Der Lasttest mit sechs `check:fast` zugleich hat sein Ziel verfehlt: acht gerissene Fristen, während andere Sessions ohne Warteschlange die CPU auslasteten. Er wird wiederholt, wenn alle Worktrees diesen Stand haben.
- Ein PR in `src/` kann die Probe „Entfernen“ oder einen nicht markierten Windows- oder macOS-Test brechen, ohne es zu merken; das zeigt die Nacht oder die Woche.
- `CI grün` ist noch keine Pflichtprüfung im Ruleset von `main` (Ticket 107).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-teststufen-a1ac586 -->

## Kommentare
