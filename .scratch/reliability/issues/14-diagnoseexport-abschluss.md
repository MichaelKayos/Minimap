---
stage: verify
---

# 14: Abschluss des Diagnoseexports prüfen

**Früher:** `technik/194`

**What to build:** Im zweiten Lauf von PR 35 fehlte nach der Freigabe des Menüs chromium.pftrace. Ein Menüstatus allein belegt keinen vollständigen Export.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

1. Chromium darf bei einer Zeitüberschreitung die übrigen Daten nicht verlieren. 2. Die Tests unterscheiden laufenden, fehlgeschlagenen und vollständigen Export, ohne die Produktfrist zu erhöhen.

## Abnahmekriterien

- [x] Der Zeitablauf lässt operations.jsonl lesbar und verhindert überlappende Aufnahmen.
- [x] Erfolg verlangt einen lesbaren Chromium-Trace und die erwarteten Ereignisse.

## Comments

- 2026-12-12, Welle 0. Aus den Nachprüfungen von PR 35, Basis `47ca5910c`.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `7695971e1`. Der E2E-Treiber prüft das Fehlerprotokoll des aktuellen Stopps und liest im Erfolgsfall den Chromium-Trace. 5 Diagnose-Tests bestanden. Der Produktcode und dessen Frist bleiben unverändert.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.

- 2026-12-13, Der Diagnosefall bestand auch im letzten vollständigen Fake-Lauf. Die Frist der Anwendung bleibt 10 Sekunden. In der Stufe real war nach dem Protokolleintrag für `--bg` das Auftragsverzeichnis noch nicht angelegt (`ENOENT`). `f9c174b00` wartet auf die erste Veröffentlichung und prüft dann die vollständige Liste auf genau einen Eintrag. Der anschließende Lauf der Stufe real bestand mit 4/4.
