---
schema_version: 3
id: "pr-feature-chat-sagt-was-geschieht-1e7fd8c"
title: "Der Chat am Handy zeigt, was gerade geschieht"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-02T01:10:32.740Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/chat-sagt-was-geschieht"
base: "main"
worktree: ".claude/worktrees/feature-chat-sagt-was-geschieht"
created_at: "2027-01-02T01:10:32.740Z"
updated_at: "2027-01-02T01:10:42.797Z"
github:
  number: 480
  url: "https://github.com/MichaelKayos/Minimap/pull/480"
  node_id: "PR_kwDOWAAyNc8AAAABcNfasw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "75b7609681d719233eeb5fd5ecfd7c75ccc70f28"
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
    skipped: 7
    failing_names: []
  additions: 1770
  deletions: 182
  changed_files: 71
  commits: 15
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T01:10:39Z"
  updated_at: "2027-01-02T01:10:42Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T01:10:42.797Z"
---

# Der Chat am Handy zeigt, was gerade geschieht

`pr-feature-chat-sagt-was-geschieht-1e7fd8c` · [#480](https://github.com/MichaelKayos/Minimap/pull/480) · Stufe: in-development

## Worum es geht

**Was:** Der Chat am Handy sagt nach dem Senden, wo deine Nachricht gerade ist: „Wird gesendet“, „Angekommen, Agent startet“, „Agent denkt nach“. Beim Öffnen steht unten, was noch lädt, und neue Antworten beginnen unter einer Marke „Neu“.

**Nutzen:** Bisher war nach dem Senden und beim Öffnen unklar, ob etwas passiert, und neue Antworten sprangen ins Bild. Jetzt siehst du, ob du warten, weiterlesen oder das Handy weglegen kannst: Ab „Angekommen“ hat der Rechner die Nachricht, auch wenn die Verbindung abreißt.

**Outcome:** Niemand schickt eine Nachricht aus Unsicherheit zweimal oder sucht, wo das Neue anfängt.

![Chat am Handy: links lädt er neue Nachrichten, daneben beginnt das Neue unter der Marke „Neu“, bei 390 und 320 Pixel Breite](https://raw.githubusercontent.com/MichaelKayos/Minimap/56407eaacf2b9446bd323e3cba9248db99d6bdd5/pr.png)

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/remote-control/issues/358-nach-dem-senden-sagen-was-geschieht.md` · gebaut, Nachprüfen
- `.scratch/remote-control/issues/339-ladeanzeige-am-ende-des-verlaufs.md` · gebaut, Nachprüfen
- `.scratch/remote-control/issues/357-neue-antworten-beim-wiederoeffnen-ruhig.md` · gebaut, Nachprüfen

## Von Hand prüfen

- Auf dem iPhone eine Nachricht senden und sofort sperren: Nach dem Entsperren steht sie genau einmal da.
- Einen Chat mit neuen Antworten wieder öffnen: Er gleitet zum Anfang des Neuen, nichts springt.
- Während des Sendens weitertippen: Das Getippte bleibt im Feld.

## Offen

- **Baut auf #479 auf** und enthält dessen Änderungen, bis er gemergt ist.
- Stürzt der Rechner selbst nach „Angekommen“ ab, bevor der Auftrag beginnt, bleibt der Text als Entwurf am Handy. Bilder und Dateien sind nach einem Neuladen nicht mehr dabei.
- Reißt die Verbindung beim Senden ab und man tippt weiter, geht beides zusammen als neue Nachricht ab. War die erste doch angekommen, steht ihr Text zweimal im Chat.
- Auf einem echten iPhone noch nicht angesehen.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Der Rechner bestätigt den Eingang nach höchstens 150 ms mit 202, das Handy erfragt den Ausgang mit der Kennung (`src/main/adapters/remote-control/orders.ts`). Ältere Handyseiten senden weiter wie bisher.
- Lehnt der Rechner eine Nachricht ab, kommt ihr Text ins Feld zurück, über dem, was inzwischen getippt wurde (`use-drafts.ts`).
- Eine Statuszeile für alle Schritte, mit fester Höhe (`ChatActivity.vue`, `use-step.ts`).
- Marke „Neu“ und Gleiten: `use-news.ts`, `glide-to.ts`; ohne Bewegung bei „Bewegung reduzieren“.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`: grün
- [x] `npm run quality:change`, Typen und oxlint der geänderten Dateien, Tests zu Handyseite und Handyzugriff (2.728), Regeltests (1.879): grün, vor der Übernahme von #477
- [ ] E2E `nach-einer-pause-weiterlesen`, `session-vom-handy-starten`: grün vor der letzten Änderung am Eingabefeld, danach prüft die CI
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
<!-- minimap-pr: pr-feature-chat-sagt-was-geschieht-1e7fd8c -->

## Kommentare
