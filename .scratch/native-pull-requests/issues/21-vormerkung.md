---
stage: verify
---

# 21: Freigaben pro PR, Paket und Ticket merken

**What to build:** Paket und PR teilen dieselbe Momentaufnahme. Einzelne Tickets lassen sich hinzufügen und abwählen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Paket und PR teilen dieselbe Momentaufnahme. Einzelne Tickets lassen sich hinzufügen und abwählen.
- [x] Markierungen überstehen Neustarts, verändern weder Ticketstatus noch GitHub und starten bei ausgeschaltetem Autopiloten nichts.

## Comments

Grundlage sind die [Entscheidungen zum Inkrement](../specs/inkrement-planen.md).

Der lokale Integrationslauf `npm run check` scheiterte in `pr-automation.test.ts` mit `TS2345: Type 'string' is not assignable to type 'EntryPath'`. Die Testdaten verwenden jetzt `entryPath`. Die Typprüfung in `npm run check:fast` bestand danach.

Electron hat die Einzelabwahl und die anschließende PR-Ansicht im Testprojekt geprüft.

[CI grün für c319e8376](https://github.com/MichaelKayos/Minimap/actions/runs/50844927730) einschließlich Linux-Electron, Unit-Tests, Coverage, fallow und Build. Lokal bestanden `npm run check:fast` (nach dem Commit ohne ausgewählte Tests) und `npm run quality:change -- --base 0eba83b35`. Die Electron-Journeys zur Paketanlage und zum PR-Rang bestanden unter Windows gemeinsam vor der abschließenden Auslagerung der Verdrahtung.

Von Hand nachprüfen — Ein Paket markieren, ein Ticket abwählen und nach dem Neustart die Auswahl in der PR-Übersicht vergleichen.
