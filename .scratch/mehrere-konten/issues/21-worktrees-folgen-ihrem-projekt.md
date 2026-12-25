---
stage: verify
description: "Kontoauswahl und Standardkonto des Projekts gelten in jedem seiner Worktrees, wo immer er liegt."
---
# 21: Worktrees folgen ihrem Projekt

**What to build:** Ein Worktree an einem eigenen Ort nutzt Kontoauswahl und Standardkonto seines Projekts; ist das Projekt nicht feststellbar, startet dort nichts.

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D23, D24 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Die Auswahl des Projekts gilt in einem Worktree an einem beliebigen Ort, als eigene Umgebung und als Arbeitsordner. Ein eigener Klon bleibt für sich.
  - Prüfung: critical · Test gegen echte Dateien und der Regel · manual
- [x] Ein Worktree übernimmt das Standardkonto des Projekts, bis er ein eigenes hat; die Einstellungen zeigen das übernommene.
  - Prüfung: standard · Test, Komponententest · studio
- [x] Ist das Projekt nicht feststellbar und hat ein Projekt eine Auswahl, startet kein Konto, mit eigenem Grund. Ohne Auswahl irgendwo ändert sich nichts.
  - Prüfung: critical · Test · manual

## Comments

2026-12-24: Angelegt nach dem Grilling zu den Restpunkten (D23 bis D30).

2026-12-24: Gebaut. Regel in `src/shared/accounts/project-choice.ts`, Dateien in `src/main/adapters/node-files/project-places.ts`.

- Belege: `policy.worktrees`, `project-places`, `SettingsAccounts`, `SessionTile`.
- Grenze: Worktrees eines bloßen Repositorys und Submodule gelten als eigene Projekte (D23).

2026-12-24: Nach dem Review: Verglichen werden nur noch gespeicherte Pfade, damit ein Projekt auf einem Laufwerk, das nicht antwortet, kein anderes aufhält. Ein ausgelagerter Git-Ordner (`--separate-git-dir`) nennt sein Hauptprojekt nicht; seine Worktrees gelten als nicht feststellbar (D24). Workflows prüfen auch den Arbeitsordner des Schritts.

2026-12-24: `CI grün` auf `739067126` (Linux, Windows und macOS).
