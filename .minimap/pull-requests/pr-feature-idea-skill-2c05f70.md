---
schema_version: 3
id: "pr-feature-idea-skill-2c05f70"
title: "/idea, /improve und /invent für Ideen, Verbesserungen und Werkzeuge in Minimap"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T16:49:48.779Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/idea-skill"
base: "main"
worktree: ".claude/worktrees/feature-idea-skill"
created_at: "2026-12-22T16:49:48.779Z"
updated_at: "2026-12-22T16:51:02.448Z"
github:
  number: 325
  url: "https://github.com/MichaelKayos/Minimap/pull/325"
  node_id: "PR_kwDOWAAyNc8AAAABZIW-vA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "3ad0e99d1e1c8240435c6216224acbfad8a419ca"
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
    pending: 2
    skipped: 16
    failing_names: []
  additions: 145
  deletions: 0
  changed_files: 3
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T16:50:57Z"
  updated_at: "2026-12-22T16:50:59Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T16:51:02.448Z"
---

# /idea, /improve und /invent für Ideen, Verbesserungen und Werkzeuge in Minimap

`pr-feature-idea-skill-2c05f70` · [#325](https://github.com/MichaelKayos/Minimap/pull/325) · Stufe: in-review

## Worum es geht

`/idea` bietet bestehende Ideen zur Weiterarbeit an. Für eine neue Idee richtet ein Aufruf den Minimap-Arbeitsstand, einen Worktree vom aktuellen `origin/main`, eine Ideennotiz und einen unveröffentlichten PR ein. Die Veröffentlichung als GitHub-Draft und laufende Änderungen auf GitHub brauchen eine Freigabe. Sobald die erste Version umrissen ist, lassen sich Epic, Feature und Tickets bestätigen und verknüpfen.

`/improve` leitet aus dem aktuellen Kontext und dem Backlog Verbesserungsvorschläge ab. Es bereitet die nächste Entscheidung für ein Grilling vor. `/invent` nutzt diese Zielklärung, bevor es ein Werkzeug auswählt.

`/invent` prüft bei Blockaden zuerst vorhandene Funktionen, Einstellungen und Werkzeuge. Für verbleibende Lücken zeigt der Skill, wo wiederverwendbare Befehle hingehören und wie eine Erweiterung für das geöffnete Projekt entsteht.

## Tickets

Kein separates Ticket.

## Änderungen

- `.claude/skills/idea/` enthält den Interviewablauf, die Befehle `list` und `start`, die Board-Zuordnung und einen Integrationstest.
- `.minimap/templates/idea.md` startet den Skill mit optionalen Dateiverweisen.
- `src/main/adapters/sqlite/work-context-worker.ts` lässt im Clientmodus Vormerkungen laufender App-Sessions unberührt.
- `.claude/skills/improve/` und `.minimap/templates/improve.md` verbinden die Analyse vorhandener Abläufe mit dem Backlog.
- `.claude/skills/invent/` führt durch die Recherche und enthält eine Anleitung für Projekt-Erweiterungen. `.minimap/templates/invent.md` ergänzt das Session-Menü.

## Prüfung

- Skill-Validierung und Formatierung erfolgreich.
- `node --test .claude/skills/idea/idea.test.mjs` mit isoliertem Profil, Git-Remote, Studio-Idee, Erstanlage, Wiederaufnahme und Board-Zuordnung bestanden.
- 19 Tests zu Arbeitsständen und Fortsetzungen bestanden.
- Alle drei Session-Vorlagen mit und ohne Dateiverweise geprüft.
- 33 Tests zu Session-Vorlagen und Erweiterungs-API bestanden. Alle acht registrierten Erweiterungswerkzeuge sind im Leitfaden enthalten.

## Von Hand prüfen

`/idea` starten und eine neue Idee auswählen. Lokal bleiben, die erste Version abgrenzen und die Zuordnung bestätigen. Nach einer Pause über `/idea` denselben Entwurf fortsetzen.

`/improve` mit einem vorhandenen Ticket starten. Die Vorbereitung sollte die offenen Entscheidungen mit Fundstellen zeigen und das Board unverändert lassen. Anschließend sollte `/invent` die geklärten Ziele übernehmen.

`/invent Wie viele Tickets sind offen?` sollte zunächst vorhandene Werkzeuge prüfen und für eine einmalige Auskunft keine Erweiterung anlegen.

## Offen

Das vollständige Interview mit laufender GitHub-Synchronisierung wurde nicht live getestet. Abweichende Profilordner lassen sich über `MINIMAP_IDEA_PROFILE` auswählen.

<!-- minimap-pr: pr-feature-idea-skill-2c05f70 -->

## Kommentare
