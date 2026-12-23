---
stage: verify
---

# 03: Startprüfungen und `--check`

**What to build:** Vor dem ersten Abholen prüft `minimap autopilot` Git, Claude, Vertrauen, Upstream und Sperre und endet bei einem Fehler mit Grund als Wort und eigenem Exitcode; `--check` prüft nur.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q102.

## Abnahmekriterien

- [x] Prüfungen: Mindestversion von Git, `claude` gefunden und angemeldet, Ordner vertraut (always-on-agents/11), Upstream des ausgecheckten Branches erreichbar, Sperre frei.
  - Prüfung: standard · Unit-Tests je Grund mit Fakes · manual
- [x] Je Grund ein Wort in beiden Katalogen und ein fester Exitcode, dokumentiert.
  - Prüfung: standard · Tabelle in der Anleitung · manual

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 4 (e88e12806), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296).

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: [CI-Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/50775935632/job/156693356290) meldete fallow health: trust, reachable, optionLine und der Aufräum-Rückruf. Prüfungen für das Profil, den Upstream und Textausgabe ergänzt und Schalter am Aufräum-Rückruf gebündelt.

2026-12-21: [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50777928937/job/156696664198) meldete „autopilot-check.test.ts: TS2345, platform.shellVariables“. Das Ersatzteil liefert jetzt nur die abgefragten Variablen mit dem Typ des Ports.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden.
