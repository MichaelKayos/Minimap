---
schema_version: 3
id: "pr-fix-geraete-sehen-nur-erlaubtes-9dabeed"
title: "Geräte sehen nur, was ihnen gerade erlaubt ist"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-02T00:57:42.535Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "fix/geraete-sehen-nur-erlaubtes"
base: "main"
worktree: ".claude/worktrees/fix-geraete-sehen-nur-erlaubtes"
created_at: "2027-01-02T00:57:42.535Z"
updated_at: "2027-01-02T00:57:49.600Z"
github:
  number: 479
  url: "https://github.com/MichaelKayos/Minimap/pull/479"
  node_id: "PR_kwDOWAAyNc8AAAABcNXgJQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "3b6ca969686c7bcb26d252d3b3d8fd753d29c380"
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
    pending: 1
    skipped: 0
    failing_names: []
  additions: 301
  deletions: 41
  changed_files: 27
  commits: 6
  comments: 0
  closing_issues: []
  created_at: "2027-01-02T00:57:46Z"
  updated_at: "2027-01-02T00:57:49Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-02T00:57:49.600Z"
---

# Geräte sehen nur, was ihnen gerade erlaubt ist

`pr-fix-geraete-sehen-nur-erlaubtes-9dabeed` · [#479](https://github.com/MichaelKayos/Minimap/pull/479) · Stufe: in-development

## Worum es geht

**Was:** Nimmst du einem Handy ein Recht weg oder schließt ein Projekt, bekommt es daraus sofort nichts mehr, auch kein Ergebnis, das schon fertig bereitlag. Außerdem steht „Alles erlauben“ in der Geräteliste bei dem Gerät, das zuletzt bestätigt hat.

**Nutzen:** Bisher konnte ein Gerät die Liste der Sessions nach dem Entzug noch rund drei Sekunden lang abholen. Jetzt gilt ein Entzug sofort, und die Geräteliste zeigt, von wem eine Erlaubnis stammt.

**Outcome:** Kein Gerät zeigt etwas, das ihm nicht mehr erlaubt ist, in App und Server gleich.

**Vorhaben:** Erster öffentlicher Release

## Tickets

- `.scratch/remote-control/issues/398-kleinere-funde-der-sicherheitspruefung.md` · gebaut, Nachprüfen

## Von Hand prüfen

- Am Handy die Sessions öffnen und dem Gerät am Rechner das Recht entziehen: Die Liste ist am Handy sofort nicht mehr abrufbar.

## Offen

- Ist „Beim Start von Minimap aktivieren“ an und scheitert `minimap serve --remote` an einem verschwundenen Ordner oder der lokalen Tür, beginnt die eingestellte Freigabe trotzdem, bis der Server endet.
- Fällt der Entzug zwischen Einfügen und Enter, bleibt der Text im Terminal stehen, wird aber nicht abgeschickt.
- Hat ein Pull Request mehr als 3000 Dateien, steht weiter „nicht verfügbar“ da. Der wahre Grund braucht eine neue Fassung der Agenten-API.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Fertige Ergebnisse werden beim Abholen noch einmal gegen Rechte und offene Projekte geprüft (`src/main/adapters/remote-control/scope.ts`).
- Entzug mitten im Senden heißt am Handy „nicht erlaubt“ statt „nicht mehr da“.
- Ein abgelehnter Serverstart beginnt keine Freigabe.
- CLI-Sessions in einem Ordner, den nur ein Client-Token öffnete, stehen jetzt auch am Handy.
- „Berichte erlauben“ bleibt bis zur neuen Antwort gesperrt; ein alter Stand trägt einen Hinweis.
- Berichte aus geschlossenen Ordnern waren schon gesperrt, das ist jetzt mit Tests belegt.
- Unabhängige Sicherheitsprüfung ohne schwere Funde.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`, `npm run quality:change`, Typen und oxlint der geänderten Dateien: grün
- [x] Tests zu Sessions, Handyzugriff, Agenten-API, Serverstart und Handyseite (10.140): grün
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
<!-- minimap-pr: pr-fix-geraete-sehen-nur-erlaubtes-9dabeed -->

## Kommentare
