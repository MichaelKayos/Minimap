---
schema_version: 3
id: "pr-feature-liegende-nachricht-ddb9dee"
title: "Liegen gebliebene Nachrichten an Agenten starten"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-02T07:08:37.336Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/liegende-nachricht-starten"
base: "main"
worktree: ".claude/worktrees/feature-liegende-nachricht-starten"
created_at: "2027-01-02T07:08:37.336Z"
updated_at: "2027-01-02T07:10:10.434Z"
github:
  number: 484
  url: "https://github.com/MichaelKayos/Minimap/pull/484"
  node_id: "PR_kwDOWAAyNc8AAAABcQud-A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "0cd2d5544ea646507dc577323ede83d41678c27a"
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
    skipped: 26
    failing_names: []
  additions: 3604
  deletions: 313
  changed_files: 123
  commits: 50
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T07:09:58Z"
  updated_at: "2027-01-02T07:10:01Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T07:10:10.434Z"
---

# Liegen gebliebene Nachrichten an Agenten starten

`pr-feature-liegende-nachricht-ddb9dee` · [#484](https://github.com/MichaelKayos/Minimap/pull/484) · Stufe: in-development

## Worum es geht

**Was:** Ist eine ältere Nachricht an einen Agenten liegen geblieben, steht daneben jetzt „wartet auf Start“ mit dem Knopf „Starten“, am Rechner und am Handy.

**Nutzen:** Bisher sah man nicht, dass eine solche Nachricht nie beginnt, und musste sie neu schreiben. Jetzt genügt ein Tipp.

**Outcome:** Keine Nachricht an einen Agenten bleibt mehr unbemerkt liegen. Zu erkennen daran, dass liegen gebliebene Nachrichten gestartet statt neu geschrieben werden (Annahme, nicht gemessen).

![Eine liegen gebliebene Nachricht mit „wartet auf Start“ und dem Knopf „Starten“, links am Rechner, rechts am Handy](https://raw.githubusercontent.com/MichaelKayos/Minimap/0a9ca747d618430821280e96bfba3862d08faaef/pr.png)

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/remote-control/issues/504-hauptchat-am-server-startet-keinen-agenten.md` · „Starten“ gebaut, Nachprüfen

## Von Hand prüfen

- Am Handy eine liegen gebliebene Nachricht öffnen und „Starten“ tippen: Der Agent beginnt genau einmal.

## Offen

- Baut auf #476, #479 und #480 auf und enthält sie. Kommt nach ihnen in `main`; bis dahin zeigt der Vergleich auch deren Änderungen.
- Gilt nur für Unterhaltungen im alten Format. Neuere bleiben nicht liegen.
- Geht das Journal der Zustellung verloren, erscheint „Starten“ auch wieder bei früher Verworfenem.
- Ein Agent, der nur von Hand startet, braucht danach noch die gewohnte Freigabe, also einen zweiten Tipp.
- Ändert sich eine Datei, während die Inbox sie liest, erscheint „Starten“ erst beim nächsten Lesen.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Eine Regel für beide Oberflächen: `DeliveryInput.unheard` (`src/main/agent-inbox/delivery-input.ts`) nennt nur Nachrichten, deren Empfänger wirklich beginnen dürfen.
- Ein Weg zum Starten: `startUnheard` (`src/main/agent-inbox/unheard-start.ts`), vom Handy (`phone-chats.ts`) und vom Fenster (`routes/inbox.ts`).
- Ein zweiter Tipp beginnt nichts, auch gleichzeitig von beiden Geräten.
- Angehaltene Inbox, Unterhaltung oder Agenten zeigen keinen Knopf.
- Nichts startet von selbst; kein neues Dateiformat.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`, `npm run quality:change`, Typen und oxlint der geänderten Dateien: grün
- [x] Tests zu Inbox, Sessions, Handyzugriff, Agenten-API und Handyseite (26.918), Regeltests (1.879), E2E (4): grün, zusammen mit #476, #479 und #480
- [ ] `CI grün` auf dem letzten Commit

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
<!-- minimap-pr: pr-feature-liegende-nachricht-ddb9dee -->

## Kommentare
