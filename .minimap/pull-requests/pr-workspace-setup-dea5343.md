---
schema_version: 3
id: "pr-workspace-setup-dea5343"
title: "Projekt einrichten – eigener Arbeitsbereich und geschütztes main"
stage: "design"
claim:
  status: "claimed"
  since: "2027-01-01T10:50:35.012Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "workspace/setup"
base: "workspace/Luis85"
worktree: "../workspace/setup"
created_at: "2027-01-01T10:50:35.012Z"
updated_at: "2027-01-01T11:24:26.796Z"
github:
  number: 27
  url: "https://github.com/Luis85/Minimap-Fork/pull/27"
  node_id: "PR_kwDOWhOD9c8AAAABcEAOsQ"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:design"
    - "claimed"
  milestone: null
  head_sha: "60413a22e0e612106edc09f927c0c97d93510308"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 7
    failing: 0
    pending: 0
    skipped: 11
    failing_names: []
  additions: 376
  deletions: 0
  changed_files: 6
  commits: 2
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T10:58:20Z"
  updated_at: "2027-01-01T11:24:18Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T11:24:26.796Z"
features:
  - "setup-onboarding"
---

# Projekt einrichten – eigener Arbeitsbereich und geschütztes main

`pr-workspace-setup-dea5343` · [#27](https://github.com/Luis85/Minimap-Fork/pull/27) · Stufe: design

## Worum es geht

**Was:** Ein interaktiver Entwurf zeigt am Beispiel Nordlicht, wie du lokal startest. Der Projektordner bleibt als freigegebener Stand geschützt. Du arbeitest in einem eigenen Ordner daneben.

**Nutzen:** Vor dem Einrichten siehst du, wo sich deine Dateien ändern und wie Vorschläge der Agenten zu dir kommen.

**Outcome:** Wir nehmen an, dass du ohne Git-Kenntnisse den richtigen Arbeitsordner findest und erklären kannst, wer Änderungen freigibt.

![Projekt Nordlicht mit geschütztem Hauptordner und eigener lokaler Arbeitskopie für Luis85](https://raw.githubusercontent.com/Luis85/Minimap-Fork/475804c3865df9b6a5f1df1480f6531c26d184cb/einrichtung.png)

**Vorhaben:** Erster öffentlicher Release

## Tickets

`.scratch/setup-onboarding/issues/08-lokaler-arbeitsbereich.md` · im Entwurf

## Von Hand prüfen

Mit `npm ci` und `npm run clickdummy:build -- setup-onboarding/arbeitsbereich` bauen. Anschließend `.scratch/setup-onboarding/prototype/arbeitsbereich/dist/clickdummy.html` lokal öffnen.

- Beim ersten Öffnen die beiden Pfade vergleichen, einen anderen Namen eingeben und lokal einrichten.
- Abbrechen und erneut öffnen. Ohne gültigen Namen muss die Einrichtung gesperrt bleiben.

## Offen

Die Arbeitskopien und Freigaben sind simuliert. Der Entwurf ändert keine Projektdateien und startet keine Agenten. Die bisherige Git-Anbindung kennt `workspaces/<name>`. Die Zuordnung vorhandener Arbeitskopien zu `workspace/<name>` ist vor der Umsetzung zu klären.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Clickdummy mit dem echten Dialograhmen und erfundenen Daten.
- Der bestehende Einrichtungsdialog der App bleibt unverändert.

</details>

## Prüfung

**Am Entwurf geprüft.** Ohne Netzwerk in Electron geöffnet. Ein neuer Name ändert nur den persönlichen Pfad und Zweig. Ein belegter Ordner oder ein ungültiger Name blockiert das Einrichten. Mit Esc zurück, mit Strg+Enter zur simulierten Kopie. Auch mit langen Pfaden bei 700 × 560 bleibt die Aktion erreichbar.

**Bestehende App.** Der E2E-Kern und die Tests, die Projektdateien lesen, prüfen auf Regressionen. Sie belegen weder echte Arbeitskopien noch einen wirksamen Schreibschutz. Beides bleibt in diesem PR simuliert.

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push` · Format, ESLint, oxlint und 161 Regeltests bestanden
- [x] HTML-Datei offline in Electron geprüft, einschließlich Namenskonflikt, Esc, Strg+Enter und Zurücksetzen
- [x] `npm run check:fast -- main` · ressourcenschonender Modus, 2.552 Tests in 101 Dateien
- [x] `node tests/e2e/run.mjs --affected` · 35 von 35 bestanden
- [x] `npm run quality:change` · keine neuen Befunde
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

<!-- minimap-pr: pr-workspace-setup-dea5343 -->

## Kommentare
