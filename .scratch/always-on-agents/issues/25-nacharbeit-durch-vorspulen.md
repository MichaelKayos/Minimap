---
stage: verify
---

# 25: Nacharbeit durch Vorspulen

**What to build:** Mit jedem Holen spult der Wächter seine sauberen Autopilot-Worktrees auf ihren Remote-Branch vor; steht das Ticket danach wieder in der Auslöserspalte, startet nach Q24 eine Session im selben Worktree.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q100, erweitert Q24.

## Abnahmekriterien

- [x] Nur eigene Autopilot-Worktrees, nur sauber und nur vorspulen; Worktrees des Nutzers bleiben unberührt.
  - Prüfung: review · Integrationstest mit echtem Git: vorspulbar, geändert, auseinandergelaufen · manual
- [x] Geändert oder auseinandergelaufen: Ticket *hängengeblieben* mit Grund als Wort, kein Start.
  - Prüfung: standard · Unit-Test der Warteschlange · manual
- [x] Nach dem Vorspulen in der Auslöserspalte: Start im selben Worktree (Q24).
  - Prüfung: standard · Unit-Test des Wächters · manual

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 2 (97ff35ef5), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296).

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden.
