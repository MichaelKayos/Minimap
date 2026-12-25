---
schema_version: 3
id: "pr-feature-ein-server-minimap-04b962d"
title: "Agenten: ein Server minimap und dem Menschen etwas zeigen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T07:50:44.754Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/ein-server-minimap"
base: "main"
worktree: ".claude/worktrees/feature-ein-server-minimap"
created_at: "2026-12-24T07:50:44.754Z"
updated_at: "2026-12-25T07:23:45.409Z"
github:
  number: 351
  url: "https://github.com/MichaelKayos/Minimap/pull/351"
  node_id: "PR_kwDOWAAyNc8AAAABZvdi3A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "0f7366cb0c04b488b06a195d99bde4056ca1b3f6"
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
    passing: 10
    failing: 0
    pending: 0
    skipped: 29
    failing_names: []
  additions: 13080
  deletions: 6105
  changed_files: 445
  commits: 63
  comments: 1
  closing_issues: []
  created_at: "2026-12-24T07:52:08Z"
  updated_at: "2026-12-25T07:23:43Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T07:23:45.409Z"
---

# Agenten: ein Server minimap und dem Menschen etwas zeigen

`pr-feature-ein-server-minimap-04b962d` · [#351](https://github.com/MichaelKayos/Minimap/pull/351) · Stufe: in-review

## Worum es geht

**Was:** Agenten sprechen nur noch über einen Server, `minimap`, mit Minimap. Darüber können sie auch Interaktionsseiten nutzen und dir eine Datei, ein Ticket, eine Session oder eine Ansicht zeigen.

**Nutzen:** Bisher gab es zwei Server mit verschiedenen Regeln, und Codex im Terminal erreichte keinen davon richtig. Jetzt bekommt jeder Start von Claude und Codex dieselben Werkzeuge. Statt einen Pfad zu nennen, öffnet der Agent die Stelle; arbeitest du gerade, erscheint nur ein Vorschlag „Öffnen“.

**Outcome:** Annahme: Du findest schneller zu dem, wovon ein Agent spricht, und Rückfragen auf Interaktionsseiten funktionieren bei jedem Startweg gleich.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/agenten-zugriff/issues/23-spike-zustellung-des-einen-servers.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/24-operationen-aus-kern-erweiterungen.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/25-ein-token-je-session-mit-bereichen.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/26-interaktionen-als-operationen.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/27-ein-zustellweg-je-anbieter.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/28-minimap-interactions-abschalten.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/29-doku-und-e2e-ein-server.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/30-antworten-mit-einzelheit-und-abbruch.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/10-werkzeuge-steuern.md` · Nachprüfen, Messung mit Codex offen
- `.scratch/cli-aufrufe/issues/64` · offen, unter Windows teilweise geprüft

## Von Hand prüfen

- Codex-Chat (braucht die ChatGPT-Anmeldung in Minimap): „Öffne README.md“ öffnet die Datei; ein eigener Server `minimap` im Projekt wird abgelehnt
- Eine Session bittet um eine Datei, einmal in Ruhe (Wechsel), einmal mit dem Cursor in einem Feld (Vorschlag)
- Eine Session auf diesem Weg öffnen lassen und eine Zeile im Explorer hervorheben

## Offen

- Mit echten Programmen geprüft: Claude im Chat und im Hintergrund, Codex im Terminal, eine Session von vor dem Umbau (Windows). Nicht geprüft: Codex-Chat, macOS, Linux, Gemini
- Steht der Cursor in einem Terminal oder Feld, kommt immer der Vorschlag statt des Wechsels
- Gemini im Terminal erreicht die Interaktionsseiten nicht; sein Programm nimmt beim Start keinen Server entgegen
- Nach `/clear` in einer Hintergrund-Session gehören neue Fragen bis zum nächsten Wecken zur alten Session
- Sicherheitsmessung ohne abgesicherten Modus: nicht gemessen sind Firmenrichtlinien, `AGENTS.md`, macOS und Linux; so vom Nutzer bestätigt
- Klicks in einer HTML-Vorschau sind nach einem Wechsel nicht geschützt
- #343 berührt dieselben Dateien; wer zuletzt kommt, führt zusammen

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Der Server `minimap-interactions` ist entfernt; neue Werkzeugnamen und die Folgen für laufende Sessions stehen in `docs/breaking-changes.md`
- Kern-Erweiterungen tragen Operationen zur Agenten-API bei (`definePlugin`); `interactions` tut es mit 13, nur für Läufe, die Minimap selbst startet
- Ein Token je Session mit Ordner, Lauf und Ende (`src/main/agent-api/`); für `claude --bg` steht es in der Datei der Session
- Zustellung je Anbieter: `mcp_set_servers`, Datei für `--mcp-config`, `config.mcp_servers` (ADR 0047, angenommen)
- `open.*`, `go.back` und `view.highlight` laufen über die Navigation des Nutzers; Wechsel nur ohne Eingabe und ohne Ungespeichertes
- Agenten-Turns (Inbox, Prüfungen des Autopiloten) lesen `MEMORY.md` nicht mehr, wie schon der Chat
- Antworten tragen Einzelheiten zur Ablehnung; eine geschlossene Verbindung bricht den Aufruf ab

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `npm run check:fast`: nicht als ein Lauf; Typprüfung und betroffene Tests laufen in der CI
- [x] `node tests/e2e/run.mjs --affected`: in der CI des Entwurfs grün
- [x] `npm run quality:change`: kein neuer Befund (vor der letzten kleinen Änderung am Agenten-Turn)
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-ein-server-minimap-04b962d -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · **Zielarchitektur, Entwurf (G5 offen).** Plan: [zielarchitektur.md](https://github.com/MichaelKayos/Minimap/blob/be69ac9 ([Link](https://github.com/MichaelKayos/Minimap/pull/351#issuecomment-8028417710))
