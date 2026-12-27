---
stage: verify
---

# 11: Vertrauensabfrage im neuen Worktree

**What to build:** Klären, ob `claude --bg` in einem neuen Worktree-Ordner ohne Terminal an Claudes Vertrauensabfrage hängt.

**Type:** research

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q42.

## Abnahmekriterien

- [x] Belegt (Quelle oder Versuch), ob ein Worktree unter einem schon vertrauten Ordner gefragt wird.
- [x] Vorschlag ohne Änderung an Claudes Konfiguration, falls ja.

## Comments

**Recherche (2026-12-11):** [research/vertrauensabfrage.md](../research/vertrauensabfrage.md). `claude --bg` prüft das Vertrauen; ohne Terminal endet es sofort mit `Workspace not trusted.` (kein Hängen). Ein Worktree gilt aber als vertraut, wenn das Hauptrepository (Git-Wurzel des Hauptcheckouts) vertraut ist, unabhängig vom Ort; gefragt wird nur bei nie vertrautem Hauptrepository. Beleg ist die Dokumentation (permissions.md), kein Versuch; Vertrauen mittel bis hoch. Das zweite Kriterium ist erfüllt, obwohl der Regelfall nicht fragt: Vorschlag ohne Eingriff in Claudes Konfiguration, bestehende Erkennung `workspace-trust` behalten, Text auf "Hauptrepository einmal in Claude öffnen und vertrauen" prüfen, optional schreibfreier Vorab-Hinweis. Offen: einmaliger Handversuch, auch mit Junctions.
