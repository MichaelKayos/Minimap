# Welle C · Messwerte zur Typprüfung und CI

14. Dezember 2026 · [IR-15](../issues/15-heap.md) · [Vergleichslauf](https://github.com/MichaelKayos/Minimap/actions/runs/49226292989) auf macOS 15 arm64.

## IR-15 · Vier Projekte auf demselben Runner

Die [ursprüngliche Abfrage](https://github.com/MichaelKayos/Minimap/actions/runs/49164095287/job/151239606562) endete mit Heap-Erschöpfung vor dem Abschluss der Typprüfung. Das damalige Sammelprotokoll nennt keinen Teilprozess. Beim ersten Messlauf auf `3067d3db7` meldete die neue Gestenprotokollierung `TS2304: Cannot find name 'devicePixelRatio'`. Der Zugriff erfolgt nun über `window`. Die Tabelle enthält ausschließlich die beiden vollständigen Durchgänge je Projekt nach dieser Korrektur.

[Node 24](https://github.com/MichaelKayos/Minimap/actions/runs/49226292989/job/151439391094) · [Node 26](https://github.com/MichaelKayos/Minimap/actions/runs/49226292989/job/151439390844) · [Messverfahren](https://github.com/MichaelKayos/Minimap/blob/c39aee8c5/.github/workflows/wave-c-measure.yml). Je Node-Version auf demselben Rechner zuerst `abb81a62a`, danach der GitHub-Prüfmerge `8453df9c5` zu PR-Kopf `c39aee8c5`. Eigene Verzeichnisse mit `npm ci`. Je Stand zweimal nacheinander alle vier unveränderten Konfigurationen in Skriptreihenfolge. `--noEmit --extendedDiagnostics` liefert Dateizahl, Typinstanziierungen und Compilerzeit. `/usr/bin/time -l` liefert maximalen residenten Speicher je Prozess, aus Bytes in MiB umgerechnet. Standardausgabe und Fehlerausgabe können versetzt eintreffen, daher Zuordnung nach der Reihenfolge der 16 nacheinander beendeten Prozesse.

| Node | Stand | Projekt | Dateien | Instanziierungen | Compilerzeit 1 / 2 | Spitze MiB 1 / 2 |
|---|---|---|---:|---:|---:|---:|
| 24.23.0 | main | Node | 2455 | 703691 | 15.23s / 16.73s | 1234 / 1235 |
| 24.23.0 | main | Electron-Tests | 415 | 11768 | 2.28s / 1.92s | 396 / 391 |
| 24.23.0 | main | Vue | 1795 | 1382182 | 28.19s / 26.43s | 1722 / 1722 |
| 24.23.0 | main | Skripte | 660 | 205950 | 4.58s / 3.83s | 528 / 533 |
| 24.23.0 | PR 34 | Node | 3145 | 1232475 | 24.33s / 26.23s | 1713 / 1712 |
| 24.23.0 | PR 34 | Electron-Tests | 430 | 15322 | 2.16s / 1.97s | 401 / 403 |
| 24.23.0 | PR 34 | Vue | 2851 | 2328844 | 48.82s / 49.09s | 2598 / 2630 |
| 24.23.0 | PR 34 | Skripte | 845 | 288608 | 8.78s / 4.90s | 623 / 628 |
| 26.15.0 | main | Node | 2455 | 703691 | 16.58s / 15.70s | 1221 / 1232 |
| 26.15.0 | main | Electron-Tests | 415 | 11768 | 2.47s / 1.92s | 344 / 338 |
| 26.15.0 | main | Vue | 1795 | 1382182 | 27.97s / 24.68s | 1744 / 1723 |
| 26.15.0 | main | Skripte | 660 | 205950 | 4.27s / 4.51s | 500 / 496 |
| 26.15.0 | PR 34 | Node | 3145 | 1232475 | 24.83s / 26.49s | 1603 / 1625 |
| 26.15.0 | PR 34 | Electron-Tests | 430 | 15322 | 2.21s / 2.21s | 357 / 357 |
| 26.15.0 | PR 34 | Vue | 2851 | 2328844 | 47.13s / 48.67s | 2244 / 2289 |
| 26.15.0 | PR 34 | Skripte | 845 | 288608 | 7.28s / 6.10s | 546 / 552 |

Die Vue-Prüfung hat den höchsten Bedarf. Mit Node 24 meldet TypeScript im zweiten PR-Durchlauf 2.239.446 KiB (rund 2.187 MiB), nahe dem gemessenen V8-Standardlimit von 2.240 MiB. RSS umfasst weitere Speicherarten. Ein RSS-Wert allein beweist keine Heap-Erschöpfung. Beide Versionen verarbeiten rund 69 % mehr Typinstanziierungen im Webprojekt als auf main. Der [separate CI-Commit](https://github.com/MichaelKayos/Minimap/commit/34ee76bf0) setzt nur für die macOS-Typprüfung 4.096 MiB alten V8-Heap. Beide Versionen bestanden alle 16 Compilerläufe. Typstrenge, unterstützte Versionen, Einstiegslimit und produktiver Speicher blieben unverändert.

## Windows · Laufzeitgrenze

Beim [ersten Abbruch](https://github.com/MichaelKayos/Minimap/actions/runs/49214901926/job/151402960547) blieben dem Browserlauf 202 Sekunden, beim [zweiten](https://github.com/MichaelKayos/Minimap/actions/runs/49214901926/job/151419819739) 244 Sekunden. Die Grenze des gemeinsamen Jobs lag bei 25 Minuten. Der [erste getrennte Browserjob](https://github.com/MichaelKayos/Minimap/actions/runs/49224653507/job/151434042429) brauchte 516 Sekunden einschließlich Installation, davon 367 Sekunden für die Browser. Der getrennte Job verwendet denselben Stand und dieselben Voraussetzungen. Er kann parallel zur Prüfung der Quellen laufen. Das kostet eine zweite Installation. Alle Browserfälle und beide Engines bleiben verpflichtend. Die [Aufteilung](https://github.com/MichaelKayos/Minimap/commit/eaca14307) erhöht keine bestehenden Zeitlimits.
