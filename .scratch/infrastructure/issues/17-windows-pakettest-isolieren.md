---
stage: verify
---

# 17: Windows-Pakettest auf seine eigene Instanz begrenzen

**Früher:** `technik/198`

**What to build:** Der Starttest des Windows-Pakets verwendet einen festen Port und erfasst bei der Suche nach Restprozessen auch andere Instanzen desselben Pakets.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Die Prüfung auf einen Pfadpräfix unter win-unpacked reicht nicht, um Prozesse dem eigenen Testlauf zuzuordnen. Der Abbau könnte fremde Fenster schließen oder fremde Prozesse beenden.

## Entscheidungen

1. Den DevTools-Port der eigenen Instanz dynamisch ermitteln. Kein Zugriff auf fremde Fenster.
2. Prozessidentität und Zugehörigkeit prüfen. Kein pauschales Aufräumen nach Installationspfad. Ohne sicheren Nachweis keinen fremden Prozess beenden.
3. Das bisherige Zeitbudget und die Prüfung auf echte Ausgabe und verbliebene Prozesse beibehalten. Ein Fehler beim Schließen muss erkennbar bleiben.

## Abnahmekriterien

- [x] Ein Test mit zwei Instanzen desselben Pakets unterscheidet den eigenen Lauf vom fremden.
- [x] Bei einer nicht mehr passenden Prozessidentität bleibt der Prozess unberührt.
- [x] Der Pakettest unter Windows liest echte Terminalausgabe und beendet sich ohne Restprozess des Testlaufs.

## Comments

- 2026-12-12, erster Lauf unter hoher Last. Die Terminalzeile war sichtbar, das Ende blieb innerhalb der Frist unbestätigt. `artifacts/waves/win-smoke.log`. Die Prüfung von Prozesspfaden und Port stammt bereits von der Basis.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `e4da4793b`. Die dynamische CDP-Adresse gehört zur gestarteten App. Der Testläufer verwendet ein eigenes Windows-Job-Objekt, keine Prozessauswahl anhand des Paketordners. Sechs gezielte Tests bestanden. Wiederholung des isolierten Pakettests unter Windows: Terminalausgabe erkannt, App beendet, kein Restprozess (Exit 0).

- 2026-12-12, `df9d1d553`, `8470a885b` und `c219a25d2` prüfen die Browserkennung auch nach dem Verbindungsaufbau und begrenzen HTTP, WebSocket und Seitenauswertung auf die verbleibende Zeit. 20 gezielte Fälle bestanden.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.

- 2026-12-13, Der Windows-Paketbau bestand, danach scheiterte der Aufruf des Rauchtests in `check-package.mjs` am Leerzeichen in `C:\\Program Files`. Mit `a010ba8ef` läuft nur npm durch die Shell, Node direkt. Vorher scheiterte der getrennte Pfadtest, danach bestand er.

- 2026-12-13, Die nächste Paketprobe zeigte ein fokussiertes, aber als verdeckt gemeldetes Fenster. Für 30 Sekunden blieben die xterm-Zeilen leer. `a72322a1c` übernimmt ausschließlich für den Windows-Pakettest den Playwright-Schalter `--disable-backgrounding-occluded-windows`. Die App selbst bleibt unverändert. Ein Einzelstart und anschließend zwei gleichzeitig gestartete Instanzen desselben Pakets mit je eigenem Testprofil und DevTools-Port lasen die erwartete Terminalausgabe und endeten mit Code 0 ohne Restprozesse. Keine Änderung der Fristen. Protokolle `artifacts/waves/win-proof.log` und `win-double.log`.

- 2026-12-13, Auf `a72322a1c` unter Windows x64 bestand `npm run check` im Gesamtlauf mit drei Vitest-Workern. 9.083 Tests bestanden, 36 übersprungen, 773 Dateien. `quality:change -- --base 47ca5910c` bestand. 58 native PTY-Fälle, 14 Browserfälle sowie alle Electron-Stufen bestanden (Fake 215, ein Linux-Fall übersprungen, real 4, sprache 1, englisch 1). `npm run check:full` endete erst beim Paketstarttest mit Exit 1: „App (PID 48348) nach 15 s nicht beendet. Noch laufende Prozesse: Minimap.exe (38824)“. Der isolierte Wiederholungslauf von `node scripts/package/check-package.mjs` bestand ohne Restprozesse. Die Ursache des sporadisch verzögerten Endes ist offen.
