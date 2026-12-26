---
stage: verify
---

# 83: Projekt auf dem Handy wählen und öffnen

**What to build:** Unter „Einstellungen“ steht der Projektumschalter. Ein geschlossenes Projekt geht dabei am Rechner auf.

**Type:** task

**Blocked by:** 82

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 95, 96

## Abnahmekriterien

- [x] Die Wahl gilt in Chats, Inbox, Backlog, Agenten und für neue Chats und übersteht ein Neuladen; Abmelden vergisst sie.
  - Prüfung: standard · Komponententest · tests/unit/renderer/src/phone/ProjectSwitch.test.ts
- [x] Ein geschlossenes Projekt geht am Rechner in seinem Fenster auf; danach beginnt darin eine Session vom Handy.
  - Prüfung: critical · E2E · tests/e2e/jobs/18-vom-handy-weiterarbeiten/projekt-vom-handy-oeffnen.e2e.mjs
- [x] Ohne „Sessions starten“ nennt und öffnet der Rechner keine geschlossenen Projekte.
  - Prüfung: critical · Servertest · tests/unit/main/adapters/remote-control/projects.test.ts
- [x] Der Rechner öffnet nur zuletzt geöffnete Projekte und nennt dem Handy keine Pfade.
  - Prüfung: critical · tests/unit/main/remote-control/projects.test.ts
- [x] Geht ein Projekt nicht auf, steht der Grund da, und die Wahl bleibt.
  - Prüfung: review · Komponententest · tests/unit/renderer/src/phone/ProjectSwitch.test.ts

## Comments

**2026-12-26:** Gebaut. `Entwurf grün` für `ad3bf257b3` ([Lauf 51946226315](https://github.com/MichaelKayos/Minimap/actions/runs/51946226315)). Der Nachweis für Inbox, Backlog und Agenten kam danach dazu, lokal grün. Die neue Journey war vorher zweimal rot, beide Male wegen ihrer eigenen Prüfung: Sie suchte die Gruppe „Nicht geöffnet“ falsch und vertrug keine Projekte früherer Fälle. Von Hand zu prüfen: am iPhone.
