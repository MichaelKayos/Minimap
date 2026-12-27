---
stage: build
---

# 02: Befehl `minimap autopilot`

**What to build:** `minimap autopilot <Ordner>` startet den Autopilot ohne Fenster im Vordergrund, nimmt Einstellungen als Schalter und schreibt je Ereignis eine Zeile.

**Type:** task

**Blocked by:** 01, always-on-agents/22, always-on-agents/24, always-on-agents/26

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q92, Q95; ADR 0030.

## Abnahmekriterien

- [x] Schalter `--concurrency`, `--model`, `--effort`, `--permission-mode`, `--fetch <Intervall>`, `--review-limit`, `--cleanup-merged`, `--json`, `--save`; Vorrang Schalter, lokale Datei, Vorgabe; ungültige Werte enden mit Grund und Exitcode.
  - Prüfung: standard · Unit-Tests des Parsers und des Vorrangs · manual
- [x] Eine Zeile je Abholen, Start, Ergebnis, Holen und Vorspulen; `--json`: eine JSON-Zeile je Ereignis mit Formatversion.
  - Prüfung: standard · Unit-Tests der Formatierung · manual
- [x] Strg+C: nichts Neues, laufende Sessions laufen weiter, Sperre frei, Exitcode 0.
  - Prüfung: review · Integrationstest mit Signal · manual
- [ ] Die Paketkonfiguration legt den Befehl `minimap` je System in den Pfad, oder die Anleitung nennt ihn.
  - Prüfung: review · Paketkonfiguration und Anleitung · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** je Paket (Windows, macOS, Linux) installieren und `minimap autopilot --check` aufrufen.

2026-12-19: Übergabe an den Autopilot.

2026-12-21: Gebaut in Welle 3 (63e28358a), gemeinsame Prüfung in [PR 296](https://github.com/MichaelKayos/Minimap/pull/296).

Erste Integrationsläufe: [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50772290630/job/156677706049) meldete „Unused type exports: SyncResult“, [Typprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/50773286897/job/156681020074) „cleanup.test.ts(13,3): error TS2532: Object is possibly undefined“. Beides korrigiert. Windows-E2E abgebrochen nach Zeitüberschreitungen. Der Einzeltest mcp-endpunkt-endet-mit-der-app scheitert auch auf der unveränderten Basis d41ea2072 mit „Test timeout of 45000ms exceeded“.

2026-12-21: [CI grün für 5c0e1b0f6](https://github.com/MichaelKayos/Minimap/actions/runs/50779960722). Alle drei Linux-E2E-Teile, Unit-Tests, Build, ESLint, Coverage und fallow bestanden. Lokal bestanden quality:change gegen d41ea2072 und beide E2E-Fälle „Tickets ohne Klick starten lassen“. Die letzte inkrementelle Schnellprüfung ist grün. Im breiten Windows-Lauf scheiterte ein Symlink an EPERM (auch auf der Basis). Der Zeitablauf in start-ticket-revision.test.ts („Test timed out in 5000ms“) trat im Einzellauf nicht mehr auf, alle zehn Tests bestanden. Die persönliche Bestätigung nach Q115 steht aus. Die betreffenden Kriterien bleiben offen. Die automatisierten Startproben liefen mit Fake-Claude ohne laufende Nutzersessions.
