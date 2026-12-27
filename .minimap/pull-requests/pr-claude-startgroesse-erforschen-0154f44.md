---
schema_version: 3
id: "pr-claude-startgroesse-erforschen-0154f44"
title: "Einstieg der Oberfläche verkleinern"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T20:56:22.989Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/startgroesse-erforschen-cf143f"
base: "main"
worktree: ".claude/worktrees/startgroesse-erforschen-cf143f"
created_at: "2026-12-24T20:56:22.989Z"
updated_at: "2026-12-25T01:57:06.771Z"
github:
  number: 373
  url: "https://github.com/MichaelKayos/Minimap/pull/373"
  node_id: "PR_kwDOWAAyNc8AAAABZ8CQgw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "9477f9015242409db2ec38a19c2a56a409ba3e9e"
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
  additions: 1616
  deletions: 318
  changed_files: 109
  commits: 11
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T21:14:56Z"
  updated_at: "2026-12-25T01:57:05Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T01:57:06.771Z"
---

# Einstieg der Oberfläche verkleinern

`pr-claude-startgroesse-erforschen-0154f44` · [#373](https://github.com/MichaelKayos/Minimap/pull/373) · Stufe: in-review

## Worum es geht

**Was:** Minimap lädt vor dem ersten Bild nur noch die Texte, die die Startseite braucht. Alle anderen Texte kommen mit der ersten Ansicht, die sie zeigt.

**Nutzen:** Wer Minimap entwickelt, muss die erlaubte Startgröße nicht mehr bei fast jedem neuen Text anheben und trifft dort nicht mehr auf Merge-Konflikte. Für Nutzer ändert sich nichts Sichtbares.

**Outcome:** Der Einstieg ist von 992.963 auf 362.237 Bytes geschrumpft (Ziel: höchstens 425.000). Ob das Budget in den vier Wochen nach dem Merge höchstens einmal steigt, zeigt sich danach (vorher 13 Änderungen in vier Tagen). Ein schnellerer Start ist kein Ziel.

```mermaid
flowchart LR
  subgraph Vorher
    A["Start"] --> B["alle Texte, zwei Sprachen<br/>992.963 Bytes"] --> C["erstes Bild"]
  end
  subgraph Jetzt
    D["Start"] --> E["Texte der Startseite<br/>362.237 Bytes"] --> F["erstes Bild"] --> G["übrige Texte mit der ersten Ansicht"]
  end
```

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/performance/issues/07-budget-in-stufen.md` · Nachprüfen
- `.scratch/performance/issues/08-texte-mit-einem-leser.md` · nicht in diesem PR, wartet auf PR 333
- `.scratch/performance/issues/09-worker-nur-seine-texte.md` · Nachprüfen
- `.scratch/performance/issues/10-texte-der-erweiterungen-loesen.md` · Nachprüfen
- `.scratch/performance/issues/11-startseite-eigener-textzugang.md` · Nachprüfen, Startzeit offen
- `.scratch/performance/issues/12-textmodule-im-einstieg-pruefen.md` · Nachprüfen, Budget niedriger als geplant

## Von Hand prüfen

- Startzeit auf einem ruhigen Rechner mit `scripts/measure/measure-start.mjs` messen

## Offen

- **Startzeit nicht belastbar gemessen.** Zwei Läufe mit je zehn Paaren ergaben −2,3 % und +3,0 % beim ersten Bild. Das liegt unter der Grenze von 5 %, der Rechner war aber stark belastet.
- Das Budget steht auf 375.000 statt der geplanten 400.000, weil der Einstieg kleiner ausfiel.
- Offene Branches mit neuen Texten einer Kern-Erweiterung (etwa PR 333) legen sie nach dem Merge in `src/shared/plugins/<id>/messages.ts` ab.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Zwei synchrone Zugänge zu den Texten: `use-start-i18n.ts` für den Einstieg, `use-i18n.ts` für alles andere (Nachtrag in ADR 0005)
- `src/shared/i18n/start.ts`: Texte der Startseite; ein fremder Text im Einstieg scheitert an der Typprüfung
- Kern-Erweiterungen: Texte in `<id>/messages.ts` und der Liste `plugins/messages.ts`, die Daten tragen nur noch den Typ
- Vorschau: `render.worker` von 1.112.703 auf 383.569 Bytes
- `npm run budget`: Stufen von 25.000, nennt jeden fremden Text im Einstieg und trennt Texte und Code
- Plan: `.scratch/performance/specs/einstieg-verkleinern.md`

</details>

## Prüfung

<details>
<summary>Checks</summary>

- [x] `Entwurf grün` auf `9477f9015` (danach nur Tickets, Plan und Datensatz geändert)
- [x] `npm run quality:change`: kein neuer Befund
- [x] E2E Sprache und Englisch lokal bestanden, betroffene E2E in der CI bestanden
- [x] `npm run probe:remove -- canvas`, `npm run build:phone`, Live-Prüfung in beiden Sprachen
- [ ] `npm run check` lokal: 34.914 Tests bestanden, 2 rissen unter Last ihre Frist von 10 s (vor dem Umbau genauso, mit längerer Frist bestanden)
- [ ] `CI grün` auf dem letzten Commit

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-claude-startgroesse-erforschen-0154f44 -->

## Kommentare
