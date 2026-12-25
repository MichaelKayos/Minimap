---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 96: Zurück und Vor je Tab

**What to build:** Jeder Tab führt seinen eigenen Verlauf im Speicher, wie im Browser. Ein Wechsel des Tabs ist kein Schritt; Schließen verwirft den Verlauf des Tabs.

**Type:** task

**Blocked by:** 92

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidung 8. Heute ein Verlauf je Fenster (`stores/view-history.ts`, `use-view-history.ts`, höchstens 50 Einträge); Workspace-Wahl setzt ihn zurück (`recordWorkspace`).

## Abnahmekriterien

- [x] Zurück und Vor (Alt+←/→, Cmd+[ / Cmd+], Knöpfe der Titelzeile) wirken nur im vorderen Tab; die Knöpfe sind aus, wenn dieser Tab keinen Schritt hat
  - Prüfung: standard · Unit-Test des Stores · manual
- [x] Ein Wechsel des Tabs und das Öffnen eines vorhandenen Tabs ergeben keinen Eintrag; im losen Tab ist jedes Ersetzen ein Eintrag
  - Prüfung: standard · Unit-Test · manual
- [x] Workspace-Wahl setzt keinen fremden Verlauf mehr zurück; höchstens 50 Einträge je Tab
  - Prüfung: standard · Unit-Test · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 (9b534a48d, 9f0a719be, 3fcde24be), Prüfung am Ende. Verlauf je Tab (`frame/tab-history.ts`, `ViewChange.tabs`); ein Tabwechsel ist kein Schritt, Schließen verwirft den Verlauf, `reset` entfällt. Zurück stellt im vorderen Tab wieder her, auch in einem festen Tab; ein loser Tab, der durch Teilen zum Workspace-Tab wurde, erreicht seine früheren Seiten nicht mehr. E2E `zurueck-und-vor` lokal 3/3, Gegentest mit einem Verlauf je Fenster rot.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Alle Kriterien erfüllt.
