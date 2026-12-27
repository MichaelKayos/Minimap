---
stage: verify
references:
  - .scratch/app-rahmen/specs/einstellungen-neu.md
  - .scratch/app-rahmen/prototype/einstellungen-neu/README.md
---

# 89: Einstellungen: Autopilot als Abschnitt

**What to build:** Die Einstellungen des Autopiloten stehen als Abschnitt auf der Seite, in Zeilen (Abholen, Vorlagen, Session), ohne „Übernehmen“: eine Änderung gilt nach der Frist, solange keine Vorlage abgelehnt ist; beim Verlassen sofort. Der Reiter „Einstellungen“ des Dialogs Autopilot führt zum Abschnitt; der Dialog behält die Tickets.

**Type:** task

**Blocked by:** 84

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 4, 5, 16. Entwurf: `AbschnittAutopilot.vue` (bettet `AutopilotSettings.vue` ein; die Zeilenform kommt dort über CSS, beim Bau über `SettingsRow` in der Komponente). Ohne gespeicherte Konfiguration gilt `DEFAULT_AUTOPILOT`.

**Gemeinsame Dateien gehören 84:** Register, Filterindex, gemeinsames CSS und Katalog der Seite nur ergänzen, nicht umbauen; die eigene Abschnittskomponente als neue Datei, in der Zuordnung nur die eigene Zeile tauschen. 

## Abnahmekriterien

- [ ] Abschnitt Autopilot zeigt Abholen, Vorlagen und Session in Zeilen, bleibt bei 1030 px in der Spalte (Unit-Test, Messung im E2E oder `npm run live`)
- [x] Eine Änderung schreibt über `autopilot.apply` nach der Frist und beim Verlassen; eine abgelehnte Vorlage verhindert das Schreiben und nennt den Grund (Unit-Test)
- [x] Der Dialog Autopilot hat keinen Reiter Einstellungen mehr; sein Weg dorthin öffnet die Seite beim Abschnitt (Unit-Test, bestehende Tests angepasst)
- [x] Texte aus dem Katalog de und en
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün

## Comments

- 2026-12-19: Gebaut in Welle 2, Prüfung am Ende. Commits 649fddeb6, e18c67319, c6fe24d4d, b30639db5 (Merge 5c11858d0). Abweichungen: Autopilot-Komponenten nach `components/autopilot/`; der Dialog führt über ein Zahnrad im Kopf zum Abschnitt; ohne Workflow-Konfiguration schreibt der Abschnitt nicht; 1030 px über die Struktur belegt, nicht gemessen.

- 2026-12-19: CI grün auf 368087cbf (PR #121, alle Jobs). Review (Spec, Integration, Standards) ohne P0; P1 und P2 behoben. Offen von Hand: Abschnitt Autopilot zeigt Abholen, Vorlagen und Sessio.
