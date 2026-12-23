---
schema_version: 3
id: "pr-codex-native-pull-requests-281fec0"
title: "Pull Requests im Arbeitsstand entwickeln, priorisieren und prüfen"
stage: "in-review"
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/native-pull-requests"
base: "main"
worktree: null
created_at: "2026-12-18T06:02:18Z"
updated_at: "2026-12-21T14:56:40.546Z"
github:
  number: 112
  url: "https://github.com/MichaelKayos/Minimap/pull/112"
  node_id: "PR_kwDOWAAyNc8AAAABX8UmCg"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "stage:in-review"
  milestone: null
  head_sha: "dea6cdda7974d8b5b8cbe4f4ae7d630ff82f76da"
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
    passing: 14
    failing: 0
    pending: 1
    skipped: 24
    failing_names: []
  additions: 14715
  deletions: 407
  changed_files: 218
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-18T06:02:18Z"
  updated_at: "2026-12-21T14:56:08Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-21T14:56:40.546Z"
---

# Pull Requests im Arbeitsstand entwickeln, priorisieren und prüfen

`pr-codex-native-pull-requests-281fec0` · [#112](https://github.com/MichaelKayos/Minimap/pull/112) · Stufe: in-review

## Worum es geht

Ein Arbeitsstand bündelt mehrere Inkremente. Beim ersten Senden im PR-Composer entstehen Arbeitsstand, Arbeitskopie, unveröffentlichter Draft und Session. Die projektweite Übersicht zeigt lokale und mit GitHub abgeglichene Pull Requests. Der Griff in der Liste ändert die Priorität. Persönliche Favoriten haben eine eigene Reihenfolge.

## Tickets

- `.scratch/native-pull-requests/issues/01-clickdummy.md` · Prototyp abgenommen
- `.scratch/native-pull-requests/issues/02-modell.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/03-ablage.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/04-worktree.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/05-anlage.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/06-liste.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/07-details.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/08-review.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/09-pruefliste.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/10-agent.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/11-checks.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/12-stapel.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/13-merge.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/14-abschluss.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/15-vorlagen.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/16-autopilot.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/17-github.md` · implementiert · Prüfung offen
- `.scratch/native-pull-requests/issues/18-sync.md` · implementiert · Prüfung offen

## Änderungen

- [Ablauf und Domänenmodell](https://github.com/MichaelKayos/Minimap/blob/codex/native-pull-requests/.scratch/native-pull-requests/specs/ablauf.md) und [Entscheidungen](https://github.com/MichaelKayos/Minimap/blob/codex/native-pull-requests/.scratch/native-pull-requests/spec.md) mit PR-Anlage, Review und Rangfolge.
- Die Kern-Erweiterung `pull-requests` ergänzt Ribbon, Sidepanel, Liste, Board und sechs Detailansichten. Versionierte Records und private Profildaten bleiben getrennt.
- [Hauptprozess](https://github.com/MichaelKayos/Minimap/tree/codex/native-pull-requests/src/main/pull-requests) mit Projektbindung, Prüfung des aktuellen Commits, Worktree-Reservierung und expliziter Bestätigung für Push, Veröffentlichung und Merge. [ADR 0039](https://github.com/MichaelKayos/Minimap/blob/codex/native-pull-requests/docs/adr/0039-pr-freigabe-und-merge.md) hält die Grenzen fest.
- Autopilot-Übergabe für ausgewählte Tickets mit Prüfung von Ziel, Ticketfassung, Sperren und Kapazität. GitHub-Abgleich, Vorschau für Kommentare, Antworten und Beschreibungsänderungen.

## Prüfung

- [x] Prototyp visuell abgenommen. [Review mit Vorher-Nachher-Vergleich](https://github.com/MichaelKayos/Minimap/blob/codex/native-pull-requests/.scratch/native-pull-requests/research/arbeitsstand/review.md).
- [x] Gezielte Tests zu PR-Datensätzen, Wiederanlauf, Rangfolge, lokalen Git-Merges, simuliertem GitHub und geschützter Agentenübergabe.
- [x] Electron mit Testprofil unter Windows. Rang per Drag-and-drop geändert, nach Neustart geprüft, Review ohne Stufenwechsel geöffnet und Worktree-Aufräumen geprüft.
- [x] `npm run quality:change -- --base dafd60385` auf dem integrierten Stand 6d89f6170, 212 geänderte Dateien ohne neue blockierende Befunde.
- [ ] `npm run check:fast` lokal. Die vollständige Vue-Typprüfung stößt unter Windows auf `RangeError: Maximum call stack size exceeded`. Die Typprüfung unter Linux läuft in der CI.
- [x] [CI grün für 6d89f6170](https://github.com/MichaelKayos/Minimap/actions/runs/50820858055). Der Electron-Test zum Fortsetzen des Autopiloten traf beim ersten Lauf auf unvollständiges JSON. Die isolierte Wiederholung und der erneute Lauf der betroffenen CI-Gruppe bestanden.
- [ ] Manuelle Abnahme, lokale Gesamtprüfung und abschließender Nachweis der Definition of Done sind noch offen.

## Von Hand prüfen

1. Einen Arbeitsstand per Composer starten und auf demselben Stand einen zweiten PR anlegen. Beim Wechsel die getrennten Nachrichtenentwürfe und das Schreibziel prüfen.
2. In „Pull Requests“ nach Review filtern und zwei PRs am Griff tauschen. Filter lösen. Die zuvor ausgeblendeten PRs behalten ihre Ränge. Favoriten separat im Sidepanel anordnen.
3. Im Detail „Review“ öffnen, eine Abweichung mit einem Diff-Ausschnitt festhalten und nur ausgewählte Notizen an den Composer übergeben. Neue Commits erfordern eine neue Freigabe.
4. Eine Veröffentlichung bis zur Konten- und Branchvorschau durchspielen und abbrechen. Bei einem Merge bleiben Arbeitsstand und Ticketabnahme unabhängig.

## Offen

Der PR bleibt im Entwurf. Die Tests haben weder echte Nutzer-Sessions gestartet noch externe PRs veröffentlicht oder gemergt. Die GitHub-Anbindung verwendet das aktive gh-Konto und GitHub.com über origin. Forks können gelesen werden. Die lokale Kopplung und Veröffentlichung sind auf dasselbe Repository beschränkt. Der Autopilot prüft Startfenster und Parallelität. Er veröffentlicht, genehmigt und integriert Änderungen nicht selbständig. Für einen nicht vollständig lesbaren Diff oder eine unklare Arbeitskopie bleibt die Freigabe gesperrt.

## Übergaben

## Kommentare

- 2026-12-21 · Luis85 · Fortgesetzt: design, Arbeitsstand mit Haupt-Worktree und zusätzlichen Worktrees für parallele PRs, projektweite Übersicht und PR-Detailseite. Keine neuen Blocker oder Feedbackanfrage.
- 2026-12-21 · Schnellprüfung nach Merge von main (`npm run check:fast -- 3054bbca8`) fehlgeschlagen. Hauptprozess und Tests meldeten `TS2307: Cannot find module 'fast-check'`. Nach Installation der fehlenden Pakete bestand diese Typprüfung. Die Oberfläche meldete `RangeError: Maximum call stack size exceeded` in vue-tsc.
