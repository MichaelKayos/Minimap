---
schema_version: 3
id: "pr-feature-inbox-alltag-42c0517"
title: "Inbox: hängende Aufträge, Bündeln, Bedienung und Codex"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T07:50:45.622Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/inbox-alltag"
base: "main"
worktree: ".claude/worktrees/feature-inbox-alltag"
created_at: "2026-12-24T07:50:45.622Z"
updated_at: "2026-12-25T07:14:14.349Z"
github:
  number: 352
  url: "https://github.com/MichaelKayos/Minimap/pull/352"
  node_id: "PR_kwDOWAAyNc8AAAABZvdjhA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "a189df3698c2a2e07695b9a32e435d80401b8376"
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
    skipped: 20
    failing_names: []
  additions: 12238
  deletions: 1698
  changed_files: 390
  commits: 90
  comments: 1
  closing_issues: []
  created_at: "2026-12-24T07:52:08Z"
  updated_at: "2026-12-25T07:14:12Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T07:14:14.349Z"
---

# Inbox: hängende Aufträge, Bündeln, Bedienung und Codex

`pr-feature-inbox-alltag-42c0517` · [#352](https://github.com/MichaelKayos/Minimap/pull/352) · Stufe: in-review

## Worum es geht

**Was:** Die Inbox arbeitet mit Claude, Codex und Ollama nach denselben Regeln. Sie fasst Nachrichten zusammen, meldet hängende Aufträge und lässt dich „braucht dich“ schneller erledigen.

**Nutzen:** Du wählst den Anbieter, ohne auf Fähigkeiten zu verzichten: Alle drei lesen, suchen und schreiben im Ordner innerhalb derselben Grenzen. Mehrere Nachrichten kurz hintereinander kosten einen Turn statt mehrerer. Bleibt ein Auftrag stehen, erfährst du es, und eine beantwortete Frage des Autopiloten bringt seine Session wieder in Gang.

**Outcome:** Annahme: Aufträge bleiben seltener unbemerkt liegen, und je Antwort fallen weniger Turns an.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/agent-inbox/issues/17-codex-als-zweiter-provider.md` · Nachprüfen
- `.scratch/agent-inbox/issues/53-haengende-auftraege-melden.md` · Nachprüfen
- `.scratch/agent-inbox/issues/55-nachrichten-buendeln.md` · Nachprüfen
- `.scratch/agent-inbox/issues/57-braucht-dich-bedienung.md` · Nachprüfen
- `.scratch/agent-inbox/issues/61-ollama-als-anbieter-der-inbox.md` · Nachprüfen
- `.scratch/agent-inbox/issues/62-antwort-erreicht-die-echte-session-nicht.md` · Nachprüfen
- `.scratch/cli-aufrufe/issues/65-grund-beim-anhalten-geht-verloren.md` · Nachprüfen
- `.scratch/native-pull-requests/issues/26-persoenliche-kopie-bei-worktree-konfiguration.md` · Nachprüfen
- `.scratch/agent-inbox/issues/60-gemini-mit-gleichen-rechten.md` · offen, nicht in diesem PR

## Von Hand prüfen

- Ein Auftrag an Ollama mit einem Modell, das Werkzeuge kann
- Ein Auftrag an Codex mit deiner Anmeldung, Profil „Arbeitsordner“
- Der Autopilot stellt eine Frage in der Inbox (Zeile `**Frage:**`), du antwortest, seine Session arbeitet weiter

## Offen

- Gemini bleibt nur lesend (Ticket 60): Sein Programm `agy` fehlt auf dem Messrechner
- Weicht von Q28 (cli-aufrufe) ab, vom Nutzer am 25. Dezember bestätigt: Antworten setzen eine Session des Autopiloten mit ihren eigenen Startoptionen fort; „Alles erlauben“ setzt Minimap nie allein fort
- Ollama schreibt im Profil „Arbeitsordner“ ohne Rückfrage (Erweiterung von ADR 0029) und bietet „Ohne Rückfragen“ nicht an
- „Erneut versuchen“ nach einem frühen Fehler beginnt eine neue Session
- macOS und Linux sind mit echten Anbietern nicht gemessen
- Ältere Fassungen können Ledger mit gebündelten Nachrichten nicht lesen
- #351 berührt dieselben Codex-Dateien; wer zuletzt kommt, führt zusammen

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Bündel im Ledger und im Journal der Zustellung: 20 s Ruhe, höchstens 60 s oder 20 Nachrichten, „dringend“ sofort; Priorität in Eingabe, `send_message` und `delegate`
- Meldung hängender Aufträge (Vorgabe 15 min) und Ruhezeiten, beides einstellbar
- `src/main/local-agent/` und der Ordner-Server `--minimap-mcp-server=folder`: gleiche Werkzeuge für Codex und Ollama, begrenzt auf den Ordner
- `src/shared/local-agent/protected-entries.ts`: eine Liste geschützter Dateien für Claude, Codex und Ollama
- Fortsetzen beim Autopiloten: Prüfung der Optionen vor dem Anhalten, Frist ab dem Start, Nachsehen im Verlauf statt zweitem Senden
- Dialogstart liest auch Git-Einstellungen je Worktree und nennt den Grund einer Ablehnung

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `npm run check:fast`: nicht als ein Lauf; Typprüfung und 1.408 betroffene Tests lokal grün, die übrigen in der CI
- [x] `node tests/e2e/run.mjs --affected`: in der CI des Entwurfs grün (`a189df369`)
- [x] `npm run quality:change`: kein sicherer neuer Befund (`a189df369`)
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-inbox-alltag-42c0517 -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · **Zielarchitektur, Entwurf (G5 offen).** Plan: [zielarchitektur.md](https://github.com/MichaelKayos/Minimap/blob/be69ac9 ([Link](https://github.com/MichaelKayos/Minimap/pull/352#issuecomment-8028430964))
