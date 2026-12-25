---
schema_version: 3
id: "pr-test-e2e-laeufer-hilfe-6740f6e"
title: "E2E-Läufer: Hilfe zeigen und unbekannte Schalter ablehnen"
stage: "in-development"
assignees:
  - "Luis85"
collaborators: []
claim:
  status: "claimed"
  since: "2026-12-25T06:56:42.165Z"
blocked_by: []
arbeitsstand: null
branch: "test/e2e-laeufer-hilfe"
base: "test/autopiloten-basis"
worktree: null
created_at: "2026-12-25T06:56:42.165Z"
updated_at: "2026-12-25T06:56:42.165Z"
github: null
---

# E2E-Läufer: Hilfe zeigen und unbekannte Schalter ablehnen

`pr-test-e2e-laeufer-hilfe-6740f6e` · noch nicht auf GitHub · Stufe: in-development

## Worum es geht

`node tests/e2e/run.mjs --help` kennt der E2E-Läufer nicht: Er übergeht den Schalter und startet die ganze Suite, rund 20 Minuten. Dasselbe geschieht bei jedem Tippfehler, etwa `--afected`. Der Läufer soll Hilfe zeigen und unbekannte Schalter ablehnen, bevor er irgendetwas startet. Zugleich dient dieser Pull Request als Probelauf der Autopiloten aus [Pull Request 333](https://github.com/MichaelKayos/Minimap/pull/333); sein Zielbranch ist deshalb ein Testbranch.

Zu tun:

- `--help` und `-h` geben die Schalter mit je einer Zeile aus und enden mit Exit-Code 0, ohne Build, Warteschlange oder Playwright zu starten.
- Ein unbekannter Schalter nennt sich und den nächsten Schritt (`--help`) und endet mit Exit-Code 1, ebenfalls ohne etwas zu starten. Schalter, die heute gelten, gelten weiter, auch die, die `parallel.mjs` und die CI übergeben.
- Die Prüfung der Argumente steht als reine Funktion unter `scripts/lib/` und hat Unit-Tests unter `tests/unit/scripts/`.

## Tickets

- keine

## Änderungen

- `tests/e2e/run.mjs`, `scripts/lib/`, `tests/unit/scripts/`

## Prüfung

- [ ] `npm run check:fast`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit

## Von Hand prüfen

- nichts

## Offen

- nichts

## Kommentare
