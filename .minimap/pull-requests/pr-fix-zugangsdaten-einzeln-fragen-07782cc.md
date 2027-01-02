---
schema_version: 3
id: "pr-fix-zugangsdaten-einzeln-fragen-07782cc"
title: "Dateien mit Zugangsdaten fragen immer einzeln"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-02T00:41:39.131Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "fix/zugangsdaten-einzeln-fragen"
base: "main"
worktree: ".claude/worktrees/fix-zugangsdaten-einzeln-fragen"
created_at: "2027-01-02T00:41:39.131Z"
updated_at: "2027-01-02T00:41:46.130Z"
github:
  number: 478
  url: "https://github.com/MichaelKayos/Minimap/pull/478"
  node_id: "PR_kwDOWAAyNc8AAAABcNM_mw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "300579fb358ce26acdb02a183d331a10644b51ce"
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
    passing: 0
    failing: 0
    pending: 2
    skipped: 0
    failing_names: []
  additions: 261
  deletions: 23
  changed_files: 15
  commits: 7
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T00:41:43Z"
  updated_at: "2027-01-02T00:41:45Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T00:41:46.130Z"
---

# Dateien mit Zugangsdaten fragen immer einzeln

`pr-fix-zugangsdaten-einzeln-fragen-07782cc` · [#478](https://github.com/MichaelKayos/Minimap/pull/478) · Stufe: in-development

## Worum es geht

**Was:** Will ein Agent eine Datei mit Zugangsdaten ändern, etwa `.env`, fragt Minimap jedes Mal einzeln nach. Das gilt auch, wenn vorher „Alles erlauben“ oder „Für diesen Chat erlauben“ gewählt wurde.

**Nutzen:** Bisher galt ein Ja zu einer harmlosen Datei danach auch für Zugangsdaten. Jetzt lassen sich weite Erlaubnisse nutzen, ohne dass ein Agent unbemerkt an Passwörter und Schlüssel geht. App und Server verhalten sich gleich.

**Outcome:** Keine Datei mit Zugangsdaten wird ohne ausdrückliches Ja zu genau dieser Datei geändert.

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/remote-control/issues/370-zugangsdaten-bei-weitem-ja.md` · gebaut, Nachprüfen

## Von Hand prüfen

- „Alles erlauben“ wählen und den Agenten eine Testdatei `.env` ändern lassen: Die Frage erscheint am Rechner und am Handy.

## Offen

- **Grenze:** Befehle und fremde MCP-Werkzeuge nennen ihre Dateien nicht. Ändert ein Agent Zugangsdaten über einen Befehl, greift diese Frage nicht; dafür gelten die Regeln für Befehle.
- Übernimmt das Handy eine so entstandene Frage, wird der Chat dort nicht als ungelesen markiert; Status und Karte stimmen.
- Vermutet: Antwortet ein Netzlaufwerk beim Nachsehen nicht, bleibt die Frage unsichtbar.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Gemerkte Erlaubnisse prüfen vor dem Ja, ob die Anfrage Zugangsdaten betrifft (`src/main/sessions/native-allowance.ts`).
- Steht nicht fest, welche Dateien betroffen sind, wird ebenfalls gefragt.
- Die Erkennung der Dateien einer Anfrage liegt jetzt geteilt in `src/shared/sessions/request-files.ts`, für Erlaubnis und Handy dieselbe.
- Unabhängige Sicherheitsprüfung ohne schwere Funde.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`, `npm run quality:change`, Typen und oxlint der geänderten Dateien: grün
- [x] Tests zu Sessions, Handyzugriff und Texten (3.212) und Regeltests (1.879): grün
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
<!-- minimap-pr: pr-fix-zugangsdaten-einzeln-fragen-07782cc -->

## Kommentare
