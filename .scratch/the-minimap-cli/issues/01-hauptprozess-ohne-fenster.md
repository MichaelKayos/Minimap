---
stage: build
---

# 01: Hauptprozess ohne Fenster

**What to build:** Ein Einstieg startet den Hauptprozess von Minimap für einen Ordner ohne Fenster, mit Wächter des Autopilots, und hält den Ordner per Sperre für genau einen Prozess.

**Type:** task

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q91; ADR 0030.

## Abnahmekriterien

- [x] Zweiter Einstieg unter `src/main/app/` ohne `BrowserWindow`; Wächter, Board-Lesen, Worktrees, Verlauf und Statusabfrage wie mit Fenster; Reservierung und `no-window` über eine Verbindung ohne Fenster nach ADR 0024.
  - Prüfung: review · Integrationstest startet den Einstieg gegen ein Temp-Repo mit Fake-Claude · manual
- [ ] Unter Linux ohne Display lauffähig.
  - Prüfung: review · CI-Job unter Linux ohne Display startet den Einstieg · manual
- [x] Sperrdatei je Ordner im Benutzerdatenordner; zweiter Prozess oder App mit eingeschaltetem Autopilot desselben Ordners: Ablehnung mit Grund; verwaiste Sperre eines beendeten Prozesses wird erkannt.
  - Prüfung: review · Unit-Tests der Sperre, Versuch mit zwei Prozessen · manual
- [x] Ruhender Speicherbedarf ohne Sessions gemessen und im Ticket vermerkt.
  - Prüfung: standard · Messung unter Windows und Linux · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** auf einem Linux-Rechner ohne Display einmal starten.

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 1 (42ccb99cb), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296). Windows x64, Electron 45.7.0 mit Fake-Claude im leeren Test-Repo nach 30 s ohne Sessions: 182,8 MiB Arbeitssatz, 128,4 MiB privat. Zweiter Prozess mit --check abgewiesen (Exitcode 8).

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: [Linux-Probe ohne Display](https://github.com/MichaelKayos/Minimap/actions/runs/50774145743/job/156685194262) mit Fake-Claude im leeren Test-Repo bestanden. Hauptprozess ohne Sessions nach 5 s bei 198164 KiB RSS. SIGINT beendet ihn mit Exitcode 0. Die persönliche Bestätigung nach Q115 bleibt offen.

2026-12-21: [Unit-Tests](https://github.com/MichaelKayos/Minimap/actions/runs/50774145743/job/156685194267) meldeten ci-workflows.test.ts: Die erwartete Liste der Build-Schritte enthielt die neue Linux-Probe noch nicht. Die Liste wurde ergänzt.

2026-12-21: [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/50778521871/job/156701434447) meldete „tests/autopilot-cli/linux.mjs:34 probe“. Lesen der Ereignisse und Speicherprobe vom Aufbau und Abbau getrennt. Alle drei E2E-Teile, die Linux-Probe, die Unit-Tests, ESLint und Build waren grün.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden. Die persönliche Bestätigung nach Q115 steht aus. Die betreffenden Kriterien bleiben offen. Die automatisierten Startproben liefen mit Fake-Claude ohne laufende Nutzersessions.
