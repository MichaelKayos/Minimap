# 02: Befehl `minimap autopilot`

**What to build:** `minimap autopilot <Ordner>` startet den Autopilot ohne Fenster im Vordergrund, nimmt Einstellungen als Schalter und schreibt je Ereignis eine Zeile.

**Type:** task

**Blocked by:** 01, always-on-agents/22, always-on-agents/24, always-on-agents/26

**Status:** ready-for-agent

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q92, Q95; ADR 0030.

## Abnahmekriterien

- [ ] Schalter `--concurrency`, `--model`, `--effort`, `--permission-mode`, `--fetch <Intervall>`, `--review-limit`, `--cleanup-merged`, `--json`, `--save`; Vorrang Schalter, lokale Datei, Vorgabe; ungültige Werte enden mit Grund und Exitcode.
  - Prüfung: standard · Unit-Tests des Parsers und des Vorrangs · manual
- [ ] Eine Zeile je Abholen, Start, Ergebnis, Holen und Vorspulen; `--json`: eine JSON-Zeile je Ereignis mit Formatversion.
  - Prüfung: standard · Unit-Tests der Formatierung · manual
- [ ] Strg+C: nichts Neues, laufende Sessions laufen weiter, Sperre frei, Exitcode 0.
  - Prüfung: review · Integrationstest mit Signal · manual
- [ ] Die Paketkonfiguration legt den Befehl `minimap` je System in den Pfad, oder die Anleitung nennt ihn.
  - Prüfung: review · Paketkonfiguration und Anleitung · manual

## Comments

**Manuelle Prüfung nach dem Bau (Person, Q115):** je Paket (Windows, macOS, Linux) installieren und `minimap autopilot --check` aufrufen.

2026-12-19: Übergabe an den Autopilot.
