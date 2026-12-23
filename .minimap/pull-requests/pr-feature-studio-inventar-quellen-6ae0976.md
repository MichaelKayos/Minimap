---
schema_version: 3
id: "pr-feature-studio-inventar-quellen-6ae0976"
title: "Studio – von der Laufzeit zur geprüften Quelle"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-23T00:02:36.333Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/studio-inventar-quellen"
base: "main"
worktree: null
created_at: "2026-12-23T00:02:36.333Z"
updated_at: "2026-12-23T00:05:01.422Z"
github:
  number: 331
  url: "https://github.com/MichaelKayos/Minimap/pull/331"
  node_id: "PR_kwDOWAAyNc8AAAABZQNCmg"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "2532545e20e304a476a1f4631abdbd6be1c2e3b3"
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
    passing: 1
    failing: 0
    pending: 1
    skipped: 24
    failing_names: []
  additions: 52
  deletions: 0
  changed_files: 1
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T00:03:36Z"
  updated_at: "2026-12-23T00:03:38Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T00:05:01.422Z"
---

# Studio – von der Laufzeit zur geprüften Quelle

`pr-feature-studio-inventar-quellen-6ae0976` · [#331](https://github.com/MichaelKayos/Minimap/pull/331) · Stufe: in-development

## Worum es geht

In Studio → Produktmodell → Laufzeiten ist sichtbar, welche Verbraucher denselben Dateiwächter nutzen. Als Nächstes soll ein Klick auf einen Verbraucher zur richtigen Stelle der geprüften Projektfassung führen. Der erste Fall ist die gemeinsame Überwachung von Board und Konfiguration in Minimap.

## Tickets

- `.scratch/studio-ecs/issues/15-inventar.md` · offen. 06, 07 und 09 liegen zur persönlichen Abnahme vor.

## Änderungen

- Grundlage ist main nach #317 und #280, Commit 565b2ce70.
- [Plan mit Anforderungen und Prüffällen](https://github.com/MichaelKayos/Minimap/blob/feature/studio-inventar-quellen/.scratch/studio-ecs/specs/quellnavigation.md)
- [Vorhandene Aktivitätsbilanz](https://github.com/MichaelKayos/Minimap/blob/feature/studio-inventar-quellen/.scratch/studio-ecs/research/registrierungen-317.md)

## Prüfung

Erster Abgleich der beiden Anmeldestellen und der Anforderungsspur. Die Produktumsetzung und die Abnahme sind offen.

## Von Hand prüfen

Zwei Verbraucher desselben Wächters auswählen, die Fundstellen vergleichen, dann die Quelle außerhalb der App ändern. Die bisherige Zuordnung darf keine andere Datei oder Fassung öffnen.

## Offen

Der Entwurf umfasst die Auswahl und Prüfung von Quellen. Projektweite Rekonstruktion, Freigabe von Änderungen über die Agenten-API und Paketveröffentlichung bleiben Folgeaufträge.

<!-- minimap-pr: pr-feature-studio-inventar-quellen-6ae0976 -->

## Kommentare
