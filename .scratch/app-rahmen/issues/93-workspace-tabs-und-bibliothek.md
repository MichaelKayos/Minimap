---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 93: Workspace-Tabs und Bibliothek

**What to build:** Mehrere Workspace-Tabs sind nebeneinander offen. Ein gespeicherter Workspace aus Umschalter oder Seitenleiste öffnet als Tab oder bringt seinen Tab nach vorn; ein neuer ist unbenannt („Workspace 2“) bis „Als Workspace speichern …“. Die „Aktuelle Anordnung“ als eigener Eintrag entfällt.

**Type:** task

**Blocked by:** 92

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidung 6. Heute `stores/workspace-library.ts` (`select`, `capture`, `active`), `WorkspaceSwitcher.vue`, `SidebarWorkspaceList.vue`, `sidebar-workspace-rows.ts`, `workspace-library.json`. Vorlagen anwenden (`applyPreset`) wirkt auf den vorderen Workspace-Tab.

## Abnahmekriterien

- [x] Wahl eines gespeicherten Workspace öffnet ihn als Tab rechts neben dem aktiven oder bringt seinen Tab nach vorn; der Verlauf anderer Tabs bleibt
  - Prüfung: standard · Unit-Test der Bibliothek, E2E `31-workspace-ansichten` angepasst · manual
- [ ] „+“ (Neuer Workspace-Tab) öffnet einen leeren, unbenannten Workspace-Tab „Workspace n“ (kleinste freie Zahl)
  - Prüfung: standard · Unit-Test · manual
- [x] „Als Workspace speichern …“ (Kontextmenü des Tabs, Plus in der Kopfzeile) benennt den Tab und nimmt ihn in die Bibliothek; danach merkt er jede Änderung wie eine gespeicherte Ansicht
  - Prüfung: standard · Store-Test · manual
- [x] Schließen eines gespeicherten Workspace-Tabs lässt ihn in der Bibliothek; Schließen eines unbenannten verwirft seine Anordnung; Sessions laufen weiter, eine Datei mit Ungespeichertem fragt (Speichern, Verwerfen, Abbrechen)
  - Prüfung: standard · Store-Test mit Wächter · manual
- [x] Seitenleiste und Umschalter zeigen offene Workspaces als offen; „Aktuelle Anordnung“ gibt es nicht mehr; Umbenennen, Duplizieren und Löschen wirken auf den Tab mit
  - Prüfung: standard · Komponententest · studio
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 (06a4efa76, 954d9a114, 79310ebaf, 8eebc5fac, 169808ed6, c5119f0e5; Merge d9ea71e26), Prüfung am Ende. Tabs kennen ihren gespeicherten Workspace (`tabOfWorkspace`, `linkWorkspace`, Nummer „Workspace n“); Wahl öffnet einen Tab oder bringt ihn nach vorn, ohne den Verlauf zurückzusetzen; „+“, „Als Workspace speichern …“, „Umbenennen …“, „Andere Tabs schließen“; „Aktuelle Anordnung“ entfällt, offene Workspaces heißen „offen“. Entscheidung des Orchestrators: Löschen eines gespeicherten Workspace mit offenem Tab lässt den Tab unbenannt offen. Offen für 94: Öffnen eines gespeicherten Workspace als Tab fragt noch, wenn der abgehängte Tab eine ungespeicherte Datei hält; ein Inhalt kann noch in zwei Tabs stehen. Offen für 95: die unbenannte Anordnung aus layouts.json ist bei aktivem gespeichertem Workspace nach dem Start nicht erreichbar.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Offen: „+“ nimmt nicht die kleinste freie Zahl (mit „Workspace 2“ offen gibt es „Workspace 3“).
- 2026-12-23: Das offene Kriterium geht als Folgeticket 102 weiter.
