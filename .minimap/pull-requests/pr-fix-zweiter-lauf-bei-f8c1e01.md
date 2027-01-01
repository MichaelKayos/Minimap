---
schema_version: 3
id: "pr-fix-zweiter-lauf-bei-f8c1e01"
title: "Kein zweiter Lauf am Ticket, solange der erste noch weitermacht"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-01T19:50:50.790Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "fix/zweiter-lauf-bei-entscheidung"
base: "main"
worktree: ".claude/worktrees/fix-zweiter-lauf-bei-entscheidung"
created_at: "2027-01-01T19:50:50.790Z"
updated_at: "2027-01-01T19:52:26.415Z"
github:
  number: 469
  url: "https://github.com/MichaelKayos/Minimap/pull/469"
  node_id: "PR_kwDOWAAyNc8AAAABcKCM8Q"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "a70097b28053fe9bf7fcc6fd60ef0499cabf94f1"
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
    pending: 1
    skipped: 0
    failing_names: []
  additions: 490
  deletions: 46
  changed_files: 23
  commits: 9
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T19:52:23Z"
  updated_at: "2027-01-01T19:52:26Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T19:52:26.415Z"
---

# Kein zweiter Lauf am Ticket, solange der erste noch weitermacht

`pr-fix-zweiter-lauf-bei-f8c1e01` · [#469](https://github.com/MichaelKayos/Minimap/pull/469) · Stufe: in-development

## Worum es geht

**Was:** Der Autopilot und andere Auslöser beginnen ein Ticket nicht noch einmal, solange die erste Session dort noch weitermacht. Das gilt auch, wenn sie gerade beendet ist: weil sie auf deine Entscheidung oder Antwort wartet, oder weil Minimap den Chat zu einer Uhrzeit, durch ein Abo, eine Wiedervorlage oder eine Datei noch weckt.

**Nutzen:** An einem Ticket arbeiten nie zwei Läufe zugleich und überschreiben sich gegenseitig.

**Outcome:** Keine doppelt begonnenen Tickets mehr. Der Fehler ist in Tests nachgestellt, im Alltag noch nicht beobachtet.

Kein Bild: Zu sehen ist nichts Neues, das Ticket bleibt nur gehalten.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/remote-control/issues/543-zweiter-lauf-waehrend-entscheidung.md` · gebaut
- Nebenbei, je als eigener Commit: `main` ist wieder grün (`directory.ts` hatte nach #461 und #462 zusammen eine Zeile zu viel), und die Probe „Entfernen“ der Inbox kennt ihre Tests aus `remote-control/504`

## Von Hand prüfen

- Ein Ticket, dessen Lauf auf eine Entscheidung wartet, zurück in die Auslöserspalte schieben: Es beginnt kein zweiter Lauf, „Erneut starten“ lehnt ab. Nach der Antwort geht der erste weiter.

## Offen

- Ist die Freigabe für das Handy aus, hält ein Wecker das Ticket weiter, denn mit ihr geht das Wecken weiter.
- `minimap autopilot` ohne Fenster liest die Wecker nur beim Start.
- Bleibt nach einer Freigabe unklar, ob die Session weiterläuft, gibt es bis zur nächsten Sessionliste eine kurze Lücke. Vermutet, und schon vorher so.
- In der echten App mit einer zweiten Session nicht geprüft.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- **Die Regel:** `ticketClaim` (`src/shared/workflow/ticket-claim.ts`) bekommt `awaited`, die Sessions, die auch beendet weitermachen, auch unter einer früheren Kennung. Bloß verknüpfte Sessions halten weiterhin nichts.
- **Gefragt wird an vier Stellen:** Auswahl (`queue.ts`), letzte Prüfung vor jedem Start ohne Klick (`autopilot-parts.ts`), „Erneut starten“ (`retry.ts`) und `ticketHeld` für andere Auslöser.
- **Wer weitermacht:** `src/main/device-sessions/going-on.ts`. Ein abgelaufenes Abo und ein Wecker, der nach einem abgebrochenen Lauf erst wieder auf einen Menschen wartet, zählen nicht.
- **Nicht lesbar heißt gehalten**, bei Fragen wie bei Chats.
- Kein neues Dateiformat.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Betroffene Unit-Tests und Regeltests grün, die neuen vorher rot
- [x] Unabhängig gegengelesen, Funde behoben oder unter „Offen“
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-fix-zweiter-lauf-bei-f8c1e01 -->

## Kommentare
