---
stage: verify
---

# 16: Lokale Prüfungen mit begrenzter Zahl an Vitest-Workern

**Früher:** `technik/196`

**What to build:** Auf ausgelasteten Rechnern überschreiten auch unbeteiligte Tests und der Start von Workern die Fristen. Die bisherigen lokalen Läufe benötigten dazu einen eigenen Node-Vorlader.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

1. Optionales positives ganzzahliges Limit für die reguläre und schnelle Prüfung. Ohne Angabe bleiben Vitest und CI unverändert. 2. Keine Änderungen an Zeitlimits, Coverage, Testauswahl oder Qualitätsgrenzen.

## Abnahmekriterien

- [x] Die dokumentierte Einstellung begrenzt die Worker in check und check:fast.
- [x] Tests prüfen gültige und ungültige Werte. Die bisherigen Standardwerte bleiben erhalten.

## Comments

- 2026-12-12, Welle 0. Aus den Nachprüfungen von PR 35, Basis `47ca5910c`.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `ed4f17cee`. MINIMAP_TEST_WORKERS begrenzt die Worker optional in check:fast und check. Ohne Angabe bleiben die bisherigen Vorgaben erhalten. 11 fokussierte Tests bestanden. Vitest übernahm 1, der Aufruf mit 0 wurde abgewiesen.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.
