---
schema_version: 3
id: "pr-feature-ollama-gedanken-8bc768c"
title: "Ollama: Gedanken stehen nicht mehr in der Antwort"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-25T09:48:27.164Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/ollama-gedanken"
base: "main"
worktree: ".claude/worktrees/agenten-zugriff/.claude/worktrees/ollama-gedanken"
created_at: "2026-12-25T09:48:27.164Z"
updated_at: "2026-12-25T11:38:45.136Z"
github:
  number: 378
  url: "https://github.com/MichaelKayos/Minimap/pull/378"
  node_id: "PR_kwDOWAAyNc8AAAABaF57vw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "b6ddf4119ead023852b5406abc7cadea231eb2d6"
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
    passing: 9
    failing: 0
    pending: 0
    skipped: 20
    failing_names: []
  additions: 329
  deletions: 18
  changed_files: 25
  commits: 4
  comments: 0
  closing_issues: []
  created_at: "2026-12-25T10:24:20Z"
  updated_at: "2026-12-25T11:38:44Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T11:38:45.136Z"
---

# Ollama: Gedanken stehen nicht mehr in der Antwort

`pr-feature-ollama-gedanken-8bc768c` · [#378](https://github.com/MichaelKayos/Minimap/pull/378) · Stufe: in-review

## Worum es geht

**Was:** Manche Modelle von Ollama denken immer, auch wenn Denken aus ist. Ihre Gedanken stehen jetzt eingeklappt als Denkschritte im Chat statt mitten in der Antwort.

**Nutzen:** Antworten bleiben kurz und lesbar. Aufträge enden nicht mehr mit „zu groß“, obwohl die Arbeit getan ist: Die Gedanken füllen den Verlauf nicht mehr. Ein Schalter „Denken“, der bei solchen Modellen nichts bewirkt, erscheint nicht.

**Outcome:** Kleine lokale Modelle sind im Chat und in der Inbox brauchbarer. In der Probe mit `qwen3:4b` dauerte „Datei anlegen“ 23 bis 28 s statt 208 s (je ein bis zwei Läufe) und endete richtig.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/ollama-integration/issues/20-gedanken-im-text-der-antwort.md` · gebaut

## Von Hand prüfen

- Chat mit `qwen3:4b` in der App: Die Gedanken stehen eingeklappt über der Antwort, einen Schalter „Denken“ gibt es nicht.

## Offen

- Das kleine Modell wählt manchmal „Mensch fragen“ statt „Antworten“ und denkt gelegentlich länger als zwei Minuten.
- Ältere Ollama-Versionen, die `thinking.values` nicht melden, verhalten sich wie vorher.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `parseShow` liest `thinking.values` aus `/api/show`; ohne `false` darin gilt `OllamaModel.thinksAlways`.
- `adapters/ollama/run.ts` schickt dann immer `think: true`, an einer Stelle für Chat und Inbox.
- Die erzwungene Entscheidung (`format`) bleibt bei `think: false`; dort hat das Modell keinen Platz für Gedanken.
- Für solche Modelle meldet der Anbieter keinen Aufwand; der Startdialog zeigt keinen Schalter.
- Vertrag `ollama.status`: neues optionales Feld `thinksAlways`.
- Aufzeichnung `fixtures/ollama/show-qwen3_4b.json` von Ollama 0.40.25.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests der betroffenen Teile: 203 bestanden, 5 übersprungen
- [x] Probe mit echtem Ollama und `qwen3:4b`, vier Aufträge: keine Gedanken im Text; einer endete an der Frist der Probe
- [ ] `node tests/e2e/run.mjs --affected`: läuft in der CI
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
<!-- minimap-pr: pr-feature-ollama-gedanken-8bc768c -->

## Kommentare
