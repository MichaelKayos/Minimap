---
schema_version: 3
id: "pr-integration-remote-factory-5ab08a3"
title: "Remote Factory – geprüfte Lieferungen für Minimap zusammenführen"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-01T17:28:19.471Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "integration/remote-factory"
base: "main"
worktree: null
created_at: "2027-01-01T17:28:19.471Z"
updated_at: "2027-01-01T17:28:42.790Z"
github:
  number: 41
  url: "https://github.com/Luis85/Minimap-Fork/pull/41"
  node_id: "PR_kwDOWhOD9c8AAAABcIVVwQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-development"
    - "claimed"
  milestone: null
  head_sha: "698c63507ab4fafde28057be59ad5dc4cb10a951"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 1
    failing: 0
    pending: 2
    skipped: 30
    failing_names: []
  additions: 43819
  deletions: 2513
  changed_files: 668
  commits: 885
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T17:26:52Z"
  updated_at: "2027-01-01T17:28:29Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T17:28:42.790Z"
---

# Remote Factory – geprüfte Lieferungen für Minimap zusammenführen

`pr-integration-remote-factory-5ab08a3` · [#41](https://github.com/Luis85/Minimap-Fork/pull/41) · Stufe: in-development

## Worum es geht

**Was** · Dieser Entwurf sammelt die freigegebenen Änderungen der Remote Factory im Fork. Der erste Stand hält fest, dass sich die erste Version vollständig in Minimap vorbereiten und veröffentlichen lassen muss.

**Nutzen** · Das Team kann die Änderungen zusammen prüfen und vor einer Übergabe an das Hauptprojekt sehen, welche Nachweise noch fehlen.

**Outcome** · Die Freigabe von 0.1.0 setzt voraus, dass der gesamte Weg von der Auswahl des Stands bis zur bestätigten Veröffentlichung aus Minimap funktioniert.

**Vorhaben** · Zielarchitektur und App-Rahmen, siehe MichaelKayos/Minimap#369 und MichaelKayos/Minimap#357.

## Tickets

- `.scratch/release/issues/02-pakete-veroeffentlichen.md` · Kriterium 11 dokumentiert, Umsetzung und Abnahme offen.

## Von Hand prüfen

- Einen Probelauf aus Minimap starten und prüfen, dass der Entwurf unveröffentlicht bleibt.
- Eine Unterbrechung simulieren und nach dem Neustart den tatsächlichen Veröffentlichungsstand prüfen.

## Offen

- Für weitere Fork-PRs fehlt die bestätigte Auswahl zur Übernahme. #37 ist bereits Teil von #30.
- Der vollständige schnelle Testlauf war wiederholt rot. Im letzten Lauf scheiterten vier Tests am Zeitlimit und einer beim Warten auf den PR-Zustand. Alle fünf liefen einzeln grün.
- Windows, vollständige CI und die tatsächliche Veröffentlichung sind offen. Keine Freigabe für einen Merge nach main oder eine Veröffentlichung.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Gemeinsamer Stand `c1e410b8b5665170298a2a8666645bf3f25ec7c4` einschließlich Fork-main `5f8ed821fb`. Der gesamte Vergleich gegen main enthält auch diese Vorarbeiten.
- [Seit der gemeinsamen Basis](https://github.com/Luis85/Minimap-Fork/compare/c1e410b8b5665170298a2a8666645bf3f25ec7c4...698c63507ab4fafde28057be59ad5dc4cb10a951) ändern drei Commits ausschließlich Release-Plan, Spezifikation und Ticket.
- Probelauf, unveröffentlichter Entwurf und Wiederaufnahme nach einer Störung haben getrennte Prüfkriterien.

</details>

Die PR-Akte verknüpft diesen Entwurf mit Minimap. Die folgenden Funktionsprüfungen beziehen sich auf den Stand vor der reinen Aktenänderung.

## Prüfung

<details>
<summary>Checks auf 698c63507a unter Linux</summary>

- [x] `npm run check:push -- --basis=c1e410b8b5665170298a2a8666645bf3f25ec7c4`
- [x] `npm run quality:static` und `npm run quality:change`
- [x] `npx vitest run --project lint` · 1879 bestanden
- [x] Dokumentationsprüfung · 2861 bestanden, vier plattformbedingt übersprungen
- [ ] `npm run check:fast` · zuletzt 1639 von 1644 bestanden
- [x] `node tests/e2e/run.mjs --affected` · Linux mit Testdaten, 35 bestanden
- [ ] CI grün auf dem letzten Commit
- [ ] Vollständige Abnahme nach Definition of Done

</details>

<!-- minimap-pr: pr-integration-remote-factory-5ab08a3 -->

## Kommentare
