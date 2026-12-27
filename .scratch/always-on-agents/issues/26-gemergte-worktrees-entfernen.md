---
stage: build
---

# 26: Gemergte Worktrees entfernen

**What to build:** Mit der lokalen Einstellung „Gemergte Worktrees entfernen“ (ab Werk aus) entfernt der Wächter nach dem Holen eigene, saubere Autopilot-Worktrees, deren Branch in den ausgecheckten gemergt ist.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q101; ADR 0016, 0029. Verwandt: 17.

## Abnahmekriterien

- [ ] Entfernt wird nur nach den Regeln von ADR 0016: `worktree remove` ohne `--force`, `branch -d`, Squash-Prüfung; nie ein Worktree mit lebender Session.
  - Prüfung: review · Integrationstest mit echtem Git inkl. Squash-Merge und geändertem Worktree · manual
- [x] Aus ist die Vorgabe; jede Entfernung steht im Verlauf bzw. als Zeile der CLI.
  - Prüfung: standard · Unit-Test · manual
- [ ] Windows: eine Junction (etwa `node_modules`) wird vor dem Entfernen gelöst, ihr Ziel bleibt.
  - Prüfung: review · Integrationstest unter Windows mit Junction (Windows-Lauf der CI) · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** Squash-Merge und Junction einmal auf einem echten Rechner unter Windows bestätigen.

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 2 (7c80a3b9d), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296). Windows-Test mit echtem Git, Squash, geänderter Datei und Junction bestanden. Persönliche Bestätigung nach Q115 steht aus.

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/50774145743/job/156685194528) meldete „worktree-watch.ts: File has too many lines (401)“. Ansicht gekürzt. Der verschärfte Herkunftsnachweis ließ im Test cleanup-git den fremden Worktree stehen („expected false to be true“). Der Test prüft nun beide Fälle mit und ohne Nachweis und besteht unter Windows.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden. Die persönliche Bestätigung nach Q115 steht aus. Die betreffenden Kriterien bleiben offen. Fehlt der passende Eintrag im lokalen Laufverlauf, lässt der Wächter den Worktree stehen, damit keine Entfernung ohne Protokoll erfolgt.
