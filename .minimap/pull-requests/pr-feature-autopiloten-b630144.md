---
schema_version: 3
id: "pr-feature-autopiloten-b630144"
title: "Mehrere Autopiloten: Pull-Request-Ereignisse starten Workflows"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T07:29:18.661Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/autopiloten"
base: "main"
worktree: ".claude/worktrees/feature-autopiloten"
created_at: "2026-12-23T07:29:18.661Z"
updated_at: "2026-12-25T10:13:29.521Z"
github:
  number: 333
  url: "https://github.com/MichaelKayos/Minimap/pull/333"
  node_id: "PR_kwDOWAAyNc8AAAABZWpmbQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "8f30559c2f9e218449932fe0326a238696f0ab09"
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
  additions: 32534
  deletions: 1462
  changed_files: 650
  commits: 100
  comments: 1
  closing_issues: []
  created_at: "2026-12-23T07:31:03Z"
  updated_at: "2026-12-25T10:13:28Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T10:13:29.521Z"
---

# Mehrere Autopiloten: Pull-Request-Ereignisse starten Workflows

`pr-feature-autopiloten-b630144` · [#333](https://github.com/MichaelKayos/Minimap/pull/333) · Stufe: in-review

## Worum es geht

**Was:** Ein Projekt kann mehrere Autopiloten nebeneinander einsetzen. Jeder startet durch ein Ereignis, etwa ein Label an einem Pull Request, und arbeitet danach ohne Rückfrage. Drei Vorlagen bilden eine Kette: umsetzen, prüfen, nach dem Merge auswerten. Eiliges bekommt mit der „Fastlane“ Vorrang, und mehrere Rechner teilen sich die Pull Requests, ohne sich in die Quere zu kommen.

**Nutzen:** Wer mit Entwurf und Konzept fertig ist, setzt ein Label und muss die Umsetzung nicht mehr selbst anstoßen. Eingerichtet ist eine Vorlage mit zwei Klicks. Der Stapel zeigt, was läuft, was wartet, was einen Menschen braucht und welcher Rechner woran sitzt.

**Outcome:** Vom Label `ready-for-dev` bis `done` vergeht keine Zeit mehr, in der ein fertiger Entwurf nur auf einen Anstoß wartet. Annahme, noch nicht gemessen: Dafür muss die Kette mit echten Agenten in einem Zug laufen.

![Ansicht Autopiloten: drei Autopiloten mit Schalter, darunter der Stapel des Rechners mit einem Pull Request in der Fastlane, zwei angehaltenen und zwei auf anderen Rechnern (Beispieldaten)](https://raw.githubusercontent.com/MichaelKayos/Minimap/38e0a1ecfe01abe83ee6ee170fd92bf67ea4f6fe/autopiloten.png)

**Vorhaben:** Der Autopilot übernimmt mehr

## Tickets

- `.scratch/workflows/issues/70-clickdummy-autopiloten.md` · angenommen
- `.scratch/workflows/issues/71-pull-request-ereignisse.md` · Nachprüfen
- `.scratch/workflows/issues/72-ereignisdaten-als-eingaben.md` · Nachprüfen
- `.scratch/workflows/issues/73-abschluss-durch-fakten.md` · Nachprüfen
- `.scratch/workflows/issues/74-unbeaufsichtigter-agentenschritt.md` · Nachprüfen
- `.scratch/workflows/issues/75-ereignis-auswaehlen.md` · Nachprüfen
- `.scratch/workflows/issues/76-ansicht-autopiloten.md` · Nachprüfen
- `.scratch/workflows/issues/77-drei-vorlagen.md` · Nachprüfen
- `.scratch/workflows/issues/78-agent-schlaegt-autopilot-vor.md` · Nachprüfen
- `.scratch/workflows/issues/84-lauf-anhalten-und-fortsetzen.md` · Nachprüfen
- `.scratch/workflows/issues/85-anspruch-je-rechner.md` · Nachprüfen
- `.scratch/workflows/issues/86-stapel-des-rechners.md` · Nachprüfen
- `.scratch/workflows/issues/87-fastlane-markieren.md` · Nachprüfen
- `.scratch/workflows/issues/88-fastlane-haelt-andere-arbeit-an.md` · Nachprüfen
- `.scratch/workflows/issues/89-fastlane-und-ticket-autopilot.md` · Nachprüfen
- `.scratch/workflows/issues/90-ansicht-stapel-und-fastlane.md` · Nachprüfen

## Von Hand prüfen

- Die ganze Kette mit echten Agenten: Vorlagen einschalten, `ready-for-dev` setzen, bis `done` nichts klicken, mergen, Entwurf der Retro abwarten.
- Fastlane setzen, während „Umsetzen“ an einem anderen Pull Request arbeitet: Er hält an und arbeitet nach `done` in derselben Session weiter.
- Einen Agenten bitten, einen Autopiloten vorzuschlagen, und den Vorschlag einschalten.

## Offen

- **Nicht mit echten Agenten in einem Zug gelaufen.** Claude Code war auf dem Rechner zuletzt nicht nutzbar. Jeder Teil der Kette lief einmal echt; Anhalten und Fortsetzen nur von Hand, nicht durch die App.
- **Mergen ist nicht vollständig gesperrt:** `gh pr merge` und das Merge-Werkzeug sind es, `gh api` oder ein Push auf den Zielbranch nicht. Das verbieten nur die Aufträge der Vorlagen und die Branch-Regeln auf GitHub.
- Ohne Klick arbeiten nur Sessions von Claude Code. Der Ordner muss der Hauptordner des Repos und in Minimap geöffnet sein.
- Ein ausgefallener Rechner behält seine Pull Requests, bis ein Mensch sie freigibt.
- In großen Projekten dauert das Einschalten einer Vorlage 1 bis gut 2 Minuten.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Plan mit Entscheidungen: `.scratch/workflows/specs/autopiloten.md`; Verhalten: `docs/workflows.md`
- Regelmäßiges Lesen von GitHub, nur solange etwas darauf hört: ADR 0050, `src/main/pull-requests/watch.ts`
- Anspruch je Rechner über `refs/minimap/claims/`: ADR 0052, `src/main/pull-requests/claims.ts`
- Auslöser, Warteschlange und geprüfter Abschluss: `src/main/workflows/triggers/`
- Worktree je Pull Request: `src/main/workflows/git/`
- Anhalten und Fortsetzen: `src/main/workflows/halts/`, Vorrang: `src/main/workflows/fastlane/`, Tickets: `src/main/autopilot/`
- Ansicht: `src/renderer/src/components/workflows/autopilots/` und `components/pull-requests/PrStack.vue`
- Geänderte Verträge und Ablagen: `docs/breaking-changes.md`

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

Code-Stand `8f30559c2` (danach nur Tickets und PR-Datensatz):

- `npm run check:push -- --voll`: bestanden (Format, oxlint, ESLint, Regeltests, Typen, `quality:static`, Build mit Budget)
- `npm run check:fast -- bd8fa8bdc`: bestanden, 35 733 Tests, 111 übersprungen
- `npm run quality:change`: kein neuer Befund
- E2E: die volle Suite läuft in der CI, lokal auf diesem Stand nicht
- Echt gegen GitHub mit zwei Rechnerprofilen: Beide lasen dasselbe Label, genau eines startete; Freigeben, Umbenennen und Label `fastlane` gesehen
- Durchsicht aller Kriterien und ein Polierdurchgang durch getrennte, nur lesende Agenten

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-autopiloten-b630144 -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · **Zielarchitektur, Entwurf (G5 offen).** Plan: [zielarchitektur.md](https://github.com/MichaelKayos/Minimap/blob/be69ac9 ([Link](https://github.com/MichaelKayos/Minimap/pull/333#issuecomment-8028424266))
