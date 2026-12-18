---
stage: verify
---

# 35: Im Tastaturtest auf den geladenen Workspace-Umschalter warten

**Früher:** `technik/197`

**What to build:** Der Test in EnvironmentView.drawer.test.ts scheitert unter Last bei der Suche nach dem Eingabefeld.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Nach dem Tastaturbefehl ist das Suchfeld noch nicht vorhanden. Schon bei PR 35 war der Fall sporadisch rot. Im ersten Schnelllauf der neuen Welle schlug er erneut fehl.

## Entscheidungen

1. Im Test die asynchrone Komponente deterministisch laden. Die Anwendung lädt sie weiter erst bei Bedarf.
2. Keine höhere Frist und keine schwächere Prüfung.

## Abnahmekriterien

- [x] Der Test prüft weiterhin Ziel, Fokus, Vorrang des Kürzels und Rückkehr nach Escape.
- [x] Mehrere Wiederholungen und die integrierte Prüfung bestehen.

## Comments

- 2026-12-12, lokal `artifacts/waves/fast1a.log`. Test „öffnet den Workspace-Umschalter aus einem Feld vor dessen Tastaturbehandlung“.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `2f66c8bee`. Vorher scheiterte die Suche nach dem Eingabefeld. Nach dem Warten auf den echten dynamischen Import und Vue bestanden alle 13 Tests in drei unabhängigen Läufen. Der Tastaturfall dauerte dabei 2.550, 800 und 742 ms. Der erste integrierte Schnelllauf wurde nach weiteren Zusammenführungen mit laufendem Vitest beendet. Die betroffenen sechs Dateien bestanden auf einheitlichem Stand mit 69 Tests und einer Windows-Ausnahme für Dateiverweise.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.
