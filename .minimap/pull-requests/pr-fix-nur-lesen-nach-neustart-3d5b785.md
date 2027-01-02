---
schema_version: 3
id: "pr-fix-nur-lesen-nach-neustart-3d5b785"
title: "„Nur lesen“ gilt auch nach einem Neustart und in Workflows"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-02T00:18:55.260Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "fix/nur-lesen-nach-neustart"
base: "main"
worktree: ".claude/worktrees/fix-nur-lesen-nach-neustart"
created_at: "2027-01-02T00:18:55.260Z"
updated_at: "2027-01-02T00:32:00.017Z"
github:
  number: 476
  url: "https://github.com/MichaelKayos/Minimap/pull/476"
  node_id: "PR_kwDOWAAyNc8AAAABcNGm9A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "6c26c0efc1b0dcac34135fdb109c27dbae44c66e"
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
    pending: 0
    skipped: 0
    failing_names: []
  additions: 865
  deletions: 77
  changed_files: 27
  commits: 14
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T00:31:57Z"
  updated_at: "2027-01-02T00:31:59Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T00:32:00.017Z"
---

# „Nur lesen“ gilt auch nach einem Neustart und in Workflows

`pr-fix-nur-lesen-nach-neustart-3d5b785` · [#476](https://github.com/MichaelKayos/Minimap/pull/476) · Stufe: in-development

## Worum es geht

**Was:** Wer im Chatfeld „Nur lesen“ wählt, bekommt auch nach einem Neustart „Nur lesen“, genauso bei Aufwand und Modell. Ein Workflow, der den Chat weiterverwendet, hält sich ebenfalls daran. Außerdem bleibt eine Nachricht an einen Agenten nicht mehr liegen, wenn im selben Moment ein Commit läuft.

**Nutzen:** Bisher konnte ein Agent nach einem Neustart wieder Dateien ändern, obwohl „Nur lesen“ gewählt war, und ein Workflow überging die Wahl ganz. In älteren Unterhaltungen der Inbox konnte eine Nachricht still verloren gehen: Der Agent begann dann nie.

**Outcome:** Ein Agent hat nie mehr Rechte, als im Chat steht, und jede gesendete Nachricht beginnt genau einmal. Zu erkennen daran, dass beides auch nach Neustart, im Workflow und am Handy gilt.

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/remote-control/issues/545-nur-lesen-geht-beim-neustart-verloren.md` · gebaut, Nachprüfen
- `.scratch/remote-control/issues/546-workflow-uebergeht-nur-lesen.md` · gebaut, Nachprüfen
- `.scratch/remote-control/issues/504-hauptchat-am-server-startet-keinen-agenten.md` · Nachtrag gebaut, Nachprüfen
- `.scratch/testarchitektur/issues/126-rechenzeit-beim-schreiben-von-profilen-wackelt.md` · neu angelegt, offen

## Von Hand prüfen

- In einem Chat „Nur lesen“ wählen, Minimap neu starten: „Nur lesen“ steht noch da, und der nächste Auftrag ändert nichts.

## Offen

- Lehnt der Anbieter einen Auftrag wegen des Zugriffs ab, steht danach „Nur lesen“ da und bleibt jetzt auch nach einem Neustart.
- Die Inbox-Behebung betrifft nur Unterhaltungen im alten Format. Schon liegen gebliebene Nachrichten beginnen nicht von selbst; ein Knopf „Starten“ folgt getrennt.
- Vier seltene Fälle im alten Format bestanden vorher und bleiben. Sie stehen im Nachtrag zu 504, unter anderem: Wechselt der Branch, während ein Auftrag noch wartet, wird er storniert.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Ist beim Öffnen unklar, welche Wahl zuletzt galt, gilt die engere.
- Workflow im weiterverwendeten Chat: der engere der beiden Zugriffe (`workflow-native-delivery.ts`).
- Lesemodell der Inbox: Was der Nutzer gerade schrieb, zählt nie als Bestand (`src/main/agent-inbox/index.ts`); auch das Fenster meldet Geschriebenes seinem Leser (`src/main/ipc/routes/inbox.ts`).
- `serve-inbox-idle.real-git.test.ts` wartet auf den Start statt auf die Uhr und prüft die Zugriffe je Takt statt je Minute, bei gleicher Grenze.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`, `npm run quality:change`, Typen und oxlint der geänderten Dateien: grün
- [x] Tests zu Inbox, Sessions, IPC und `src/shared`: grün
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
<!-- minimap-pr: pr-fix-nur-lesen-nach-neustart-3d5b785 -->

## Kommentare
