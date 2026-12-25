---
schema_version: 3
id: "pr-test-live-status-worktree-44618f5"
title: "Live-App: status nennt den Worktree"
stage: "in-development"
assignees:
  - "Luis85"
collaborators: []
claim:
  status: "claimed"
  since: "2026-12-25T06:56:56.260Z"
blocked_by: []
arbeitsstand: null
branch: "test/live-status-worktree"
base: "test/autopiloten-basis"
worktree: null
created_at: "2026-12-25T06:56:56.260Z"
updated_at: "2026-12-25T06:56:56.260Z"
github: null
---

# Live-App: status nennt den Worktree

`pr-test-live-status-worktree-44618f5` · noch nicht auf GitHub · Stufe: in-development

## Worum es geht

`npm run live -- status` nennt Port und Profil der laufenden Live-App, aber nicht, aus welchem Worktree sie stammt. Arbeiten mehrere Sessions an einem Rechner, hält eine die App der anderen für ihre eigene. Der Stand soll den Worktree nennen. Zugleich dient dieser Pull Request als Probelauf der Fastlane aus [Pull Request 333](https://github.com/MichaelKayos/Minimap/pull/333); sein Zielbranch ist deshalb ein Testbranch.

Zu tun:

- `start` schreibt den Worktree (`repo`) in die Zustandsdatei, `status` zeigt ihn. Eine ältere Zustandsdatei ohne das Feld bleibt lesbar.
- Läuft schon eine App, nennt die Meldung von `start` deren Worktree.
- Ein Satz dazu in `docs/howto/live-pruefung.md`.
- Neue Logik ohne Electron liegt in `scripts/lib/live-app.mjs` und hat Unit-Tests.

## Tickets

- keine

## Änderungen

- `scripts/dev/live.mjs`, `scripts/lib/live-app.mjs`, `docs/howto/live-pruefung.md`, Unit-Test

## Prüfung

- [ ] `npm run check:fast`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit

## Von Hand prüfen

- nichts

## Offen

- nichts

## Kommentare
