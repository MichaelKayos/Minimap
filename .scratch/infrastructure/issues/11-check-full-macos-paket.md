---
stage: verify
---

# 11: `check:full` prüft das macOS-Paket

**Früher:** `technik/45`

**What to build:** `npm run check:full` baut unter macOS das Paket, prüft seinen Inhalt und startet es kurz, wie unter Windows (`check-win-package.mjs`, `smoke-win-package.mjs`).

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

## Hintergrund

`install-app` baut das macOS-Paket und installiert es, prüft es aber nicht. 44 führt die Auswahl nach `process.platform` in `check:full` ein und macht Linux; dieses Ticket ergänzt macOS.

## Abnahmekriterien

- [x] Paketprüfung für macOS (Inhalt der `.app`, wie unter Windows).
- [x] Starttest für macOS.
- [x] `check:full` nutzt beide unter macOS; die README nennt sie.
- [x] Auf einem Mac gelaufen; das Ergebnis steht unter Comments.

## Comments

- Abgeteilt aus 10 bei der Triage am 2026-12-08.
- Hinweis aus 44 (2026-12-08): `scripts/check-package.mjs` wählt nach `process.platform`; für macOS fehlt dort nur ein Eintrag `darwin` mit Bau und Starttest. Der Ablauf des Starttests steht in `scripts/lib/smoke.mjs` (nachgebautes `claude`, Terminal anhängen, Beenden prüfen); Vorlage für macOS ist `smoke-linux-package.mjs` (Login-Shell: eigenes HOME/ZDOTDIR, WebGL aus).

- 2026-12-10, Hinweis aus security/08: Das erste Kriterium ist teilweise vorbereitet. `scripts/package/check-mac-package.mjs` prüft die Fuses des Programms in `Minimap.app/Contents/MacOS`, es gibt `build:mac`, und `check-package.mjs` hat einen Eintrag `darwin` ohne Starttest. Der Rest der Inhaltsprüfung (node-pty, Lizenzen, asar), der Starttest und der Lauf auf einem Mac fehlen. Nichts abgehakt.

- 2026-12-12, Welle 0, Basis `47ca5910c`. 1. Die vorhandene Paketprüfung für Apple Silicon in check:full einbinden und das Paket mit isoliertem Profil kurz starten. 2. Keine Installation oder Änderung der Nutzerdaten. Ausführung auf dem Mac bleibt getrennt nachzuweisen.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `d8b8bfcc4`, `e3a73833c`, `72bb8601c`. Paketinhalt und Start im eigenen Profil sind verdrahtet. 14 Windows-Tests mit Modellpaketen bestanden, Unix-Ausführrechte wurden übersprungen. Echte Ausführung auf Apple Silicon und Linux erforderlich.

- 2026-12-12, Die neue Prozessprüfung meldet Restprozesse und schlägt fehl. `9281bc68e` entfernt Signale an fremde oder neu vergebene PIDs aus einer vorigen ps-Momentaufnahme. `eb47cf13e` trennt Paketprüfung und Aufräumen nach dem ersten Befund des Quality-Audits.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code. Der erste Gesamtlauf meldete viermal `Failed to start threads worker` bei 8.965 bestandenen Tests. Die vier Dateien bestanden auf Basis und Zweig mit je 83/83. Die sechs Zeitüberschreitungen im Schnelllauf betrafen Setup, Epics und die Unix-Simulation. Die drei Dateien bestanden auf beiden Ständen mit je 66/66. Die vier verletzten Testgrenzen und die auffälligen Funktionen im ersten Audit wurden korrigiert.

- 2026-12-13, Die CI baut und prüft das macOS-Paket: Job `macos-package` („Paket für macOS arm64“) in `.github/workflows/electron-e2e.yml` auf `macos-15` (Apple Silicon) führt `npm run build:mac` aus (mit `check-mac-package.mjs`, das jetzt auch das mitgelieferte ripgrep startet) und danach `smoke-mac-package.mjs`. Ad hoc signiert wie in `electron-builder.yml`, ohne Zertifikat und Notarisierung. Damit erfüllt ein grüner Lauf dieses Jobs Kriterium 4 („Auf einem Mac gelaufen“): Abhaken und in die Prüfspalte erst mit dem Ergebnis des Laufs im Pull Request. Gleich daneben neu `linux-package` (10) auf `ubuntu-24.04` mit `build:linux` und `smoke-linux-package.mjs` unter xvfb.

- 2026-12-13, Ergebnis auf dem Mac (Kriterium 4): Job `macos-package` im Pull Request #46 (Lauf 49079573631, Runner `macos-15`, Apple Silicon) grün in 1:19 min. `check-mac-package.mjs`: Fuses, `app.asar`, Lizenzen, node-pty 1.2.0-beta.19 für darwin-arm64 und lauffähiges ripgrep. `smoke-mac-package.mjs`: „Terminal angehängt, Ausgabe gelesen“, „Paket gestartet, Terminal angehängt, App beendet, kein Prozess übrig.“ Hinweis: In Pull Requests überspringt electron-builder das Signieren („Current build is a part of pull request“); die App startete trotzdem. Prüfungen: Typprüfung, ESLint, Unit-Tests und fallow in der CI grün (Windows, macOS), lokal `npm run quality:change -- --base origin/main` ohne Befund. Alle Kriterien erfüllt, in die Prüfspalte.
