---
schema_version: 3
id: "pr-feature-zielarchitektur-umbau-36991ce"
title: "Zielarchitektur: der Umbau in Tickets"
stage: "refinement"
claim:
  status: "claimed"
  since: "2026-12-24T16:58:14.498Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/zielarchitektur-umbau-tickets"
base: "main"
worktree: ".claude/worktrees/feature-zielarchitektur-umbau-tickets"
created_at: "2026-12-24T16:58:14.498Z"
updated_at: "2026-12-25T09:53:15.591Z"
github:
  number: 369
  url: "https://github.com/MichaelKayos/Minimap/pull/369"
  node_id: "PR_kwDOWAAyNc8AAAABZ45iDA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "ready-for-dev"
    - "stage:refinement"
  milestone: null
  head_sha: "6fa31f61b2ddbbf6677e1352ef4245525b871e36"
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
    passing: 3
    failing: 0
    pending: 3
    skipped: 17
    failing_names: []
  additions: 20685
  deletions: 158
  changed_files: 320
  commits: 72
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T17:34:33Z"
  updated_at: "2026-12-25T09:53:14Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T09:53:15.591Z"
---

# Zielarchitektur: der Umbau in Tickets

`pr-feature-zielarchitektur-umbau-36991ce` · [#369](https://github.com/MichaelKayos/Minimap/pull/369) · Stufe: refinement

## Worum es geht

**Was:** Minimap bekommt einen Kern, der ohne Fenster läuft und alles, was die App kann, als Operation anbietet. Fenster, Kommandozeile, MCP, HTTP und Erweiterungen sind danach nur noch Wege zu demselben Kern. Dieser Pull Request hält den Plan und alle Tickets dafür und wird danach selbst bebaut.

**Nutzen:** Heute geht vieles nur im Fenster, und jeder Weg in die App hat eigene Regeln. Danach arbeitet ein Mensch oder ein Agent über die Kommandozeile so wie in der App, mit denselben Rechten und denselben Rückfragen, und ein Agent findet selbst heraus, was er tun darf.

**Outcome:** Eine Annahme, kein gemessener Störfall. Sie gilt als getragen, wenn ein Ablauf des Boards ohne Fenster über die Kommandozeile gegen den Kern läuft (Test der Hypothese nach den ersten vier Schritten); scheitert er, entscheidet der Nutzer, ob der Rest gebaut wird.

**Vorhaben:** neben der Roadmap

## Tickets

285 Tickets in 24 Bereichen unter `.scratch/<bereich>/issues/`: 261 sind baubar (`ready-for-agent`), 23 sind Vorarbeiten und erledigt (`resolved`), eins wartet auf seine Triage. Gebaut ist noch keins. Die Liste mit Stand und Blockern je Ticket steht im Plan `.scratch/architecture/specs/zielarchitektur.md`, Abschnitt „Tickets des Umbaus“.

| Schritt | Was |
| --- | --- |
| 1 bis 3 | Katalog der Operationen, Kern ohne Fenster mit Türen, Aufrufer und Rückfrage |
| 4 | Board im Katalog; Test der Hypothese |
| 5 bis 7 | Session-Kern, Harness (Teile 1 und 2), Einstellungen als Schicht |
| 8 und 9 | Harness (Teile 3 bis 7); die übrigen Bereiche in den Katalog |
| 10 und 11 | Sonderrechte der Kern-Erweiterungen abbauen; HTTP und Remote Control als Gesicht |
| 12 | Projekt-Kit für geklonte Projekte ohne Minimap |

**Gebaut wird zusammen mit #357** (App-Rahmen als Hülle) in einer Sitzung, in Paketen und nach sechs Meilensteinen: `.scratch/architecture/specs/bauauftrag-umbau-und-rahmen.md`. Dieser Pull Request geht zuerst nach `main`, #357 danach.

## Von Hand prüfen

nichts

## Offen

- **Wartet auf andere Pull Requests:** 37 Tickets der ersten vier Schritte bauen erst, wenn #351 in `main` liegt; weitere hängen an #333 und #352. 17 Tickets sind sofort frei.
- **Gates:** Der Nutzer hat G1 bis G5 mit Grund übersprungen (Plan, Abschnitt „Gates“); die Prüfer hatten „nicht erfüllt“ empfohlen, ihre Befunde sind eingearbeitet.
- **Prüfung im Entwurf:** Der Lauf der CI am Entwurf fährt nicht alle Regeltests und keine Coverage. Der volle Lauf kommt erst, wenn der Pull Request bereit ist; bis dahin prüft die bauende Sitzung lokal.
- ADR `0054` steht noch auf „Vorgeschlagen“.
- Die Beschreibung von #344 und die Erklärseite sind älter als dieser Stand.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Plan `.scratch/architecture/specs/zielarchitektur.md`: Anforderungen A1 bis A28, Entscheidungen E1 bis E290, zwölf Schritte.
- 285 Tickets im Format von `docs/agents/issue-tracker.md`, je mit `Plan:`, `**Anforderungen:**` und einer Zeile `Prüfung:` je Kriterium.
- Gemeinsamer Bauauftrag mit #357 und Startprompt für die bauende Sitzung (`.scratch/architecture/specs/`).
- Einordnungen, Entwürfe und Prüfberichte unter `.scratch/architecture/research/`, darunter die Belege je Meilenstein und die Kosten eines Pushes in der CI.
- ADR `0054` bis `0056` und der Abschnitt „Zielarchitektur“ in `docs/architecture.md`.
- Noch kein Code.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:fast`: bestanden
- [ ] `node tests/e2e/run.mjs --affected`: nicht gelaufen, der Pull Request ändert noch keinen Code
- [ ] `npm run quality:change`: nicht gelaufen, der Pull Request ändert noch keinen Code
- [ ] `CI grün` auf dem letzten Commit: als Entwurf zählt `Entwurf grün`
- [x] `npm run check:push`: bestanden
- [x] `npm run wertstrom:spur -- .scratch/architecture/specs/zielarchitektur.md`: 28 von 28 Anforderungen mit Ticket
- [ ] Regeln aus `DEFINITION_OF_DONE.md`: noch nichts gebaut

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-zielarchitektur-umbau-36991ce -->

## Kommentare
