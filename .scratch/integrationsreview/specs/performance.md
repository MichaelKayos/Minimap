# Performance und Ressourcen

**Die kleinen lokalen Fälle reagieren überwiegend zügig. Der Verlauf wächst mit jeder Nachricht, und bei gleichzeitiger Terminalausgabe sind einzelne Verzögerungen viel länger als der Median.** Kein Grund, das Einstiegsbudget zu erhöhen. Die folgenden Einzelmessungen vergleichen keine Releases.

## Eigene Windows-Messung

Playwright gegen den Electron-E2E-Bau, Testprojekt Nordlicht, drei Prozessstarts mit demselben isolierten Profil. Zeit ab Aufruf von _electron.launch bis Projektknopf sichtbar und bis erste Kachel nach automatischem Klick sichtbar. Nach drei Sekunden fünf Prozesse über app.getAppMetrics summiert. Messung während anderer Testarbeit, ohne geleerte Betriebssystem-Caches.

| Durchgang | Projektknopf | Kachel ab Start | Arbeitssatz gesamt | CPU-Summe |
|---|---:|---:|---:|---:|
| Frisches Testprofil | 8.762 ms | 11.077 ms | 868 MiB | 1,37 % |
| Wiederstart 1 | 8.216 ms | 10.240 ms | 849 MiB | 0,67 % |
| Wiederstart 2 | 8.992 ms | 11.082 ms | 859 MiB | 0,80 % |

Der Startwert enthält Treiber, Prozessaufbau und Fenstererkennung. Die Differenz nach Auswahl beträgt 2.315, 2.024 und 2.090 ms. Gemeinsame Speicherseiten können mehrfach zählen. Drei CPU-Stichproben sind kein Langzeit-Leerlauftest. Vor einem Eingriff Paket gegen main mit gleichem Profil und gleicher Maschine messen, Zeitpunkte im Prozess getrennt erfassen.

| Last | Beobachtung | Schluss |
|---|---|---|
| Drei Sessions mit je 5 MB, MESSUNG08 | 1,345 s, 165 IPC-Datenmeldungen, 114/s, Echo Median 4 ms, Maximum 360 ms, Hauptprozess p99 110 ms | Obere Ausreißer zuerst mit reproduzierbarer Last prüfen. Kein allgemeiner Nachweis verzögerungsfreier Eingabe. |
| Shell, MESSUNG42 | 5 MB in 535 ms, Echo Median 2 ms, Maximum 138 ms, nach Neuladen 692 ms bis Shell | Anderes Lastprofil als drei Sessions. |
| Dauerstrom 15 s, tests/e2e/fake/28-shell-oeffnen.e2e.mjs | 69 IPC-Datenmeldungen/s, 62 Echos, Median 11 ms, p95 50 ms, Maximum 54 ms, Stopp nach Ctrl+C 132 ms. Renderer-Heap 22 → 44 MB. | Während Ausgabe wächst der Puffer. Ohne Nachmessung nach Freigabe kein Leckbefund. |
| 22 Kacheln, MESSUNG12 | Groß drei Spalten und acht sichtbar, klein zwei Spalten und drei sichtbar. | Keine 22 realen Modellprozesse. |
| Markdown, Chromium 159.0.8154.6 | tests/web/markdown-live.web.mjs, vor Eingabe bis Bild nach Aktualisierung, 1280 × 900. Pegelbuch 51/37/37/35/37/29 ms, 1.000 Zeilen 74/53/70/55/52/51 ms. | Median 37 bzw. 54 ms. Erster Reader-Aufruf der Größenprobe 628 ms, weitere 52–85 ms. |
| Gastfenster | 20 Einfriervorgänge in browser-host.e2e.mjs:290 ff., Windows-Grenze p95 ≤ 150 ms erfüllt. Nach 8 Abstürzen, 8 Schließungen und 4 beforeunload-Zyklen keine verbleibenden Gäste im Test. | Der genaue p95 lag nicht im Konsolenprotokoll. Kein Dauerbetrieb vieler gleichzeitiger Gäste. |

## Langer Chat

Chromium mit Vite, /?view=native&lang=en, 1100 × 768. Jeweils dieselbe Größenordnung von 240 Zeichen plus laufende Nummer über die Eingabe senden, auf leeres Feld warten. Der Ersatz antwortet lokal. Alle 25 Nachrichten nach angeforderter Garbage Collection Performance.getMetrics auslesen.

| Zusätzliche Aufträge | DOM-Knoten | JS-Heap in MiB | kumulierte Taskzeit |
|---:|---:|---:|---:|
| 0 | 500 | 13,5 | 0,04 s |
| 25 | 2.750 | 18,7 | 0,65 s |
| 50 | 5.000 | 24,0 | 1,43 s |
| 75 | 7.250 | 21,3 | 2,41 s |
| 100 | 9.500 | 23,2 | 3,61 s |

90 zusätzliche Knoten je Testwechsel, Taskzeit im letzten Viertel rund 1,20 s gegenüber 0,61 s im ersten. Die Messung enthält Treiberaktionen und Speicherbereinigung. Verlauf bleibt sichtbar, daher kein Beweis für ein Speicherleck. Vor M15 bei 100/500/1.000 Turns Suchsprung, Auswahl, Rückkehr zur Lesestelle und Eingabelatenz mit unverändertem Referenzfall messen. Erst bei belegtem Engpass das Renderfenster begrenzen. Nicht blind frühere Nachrichten entfernen.

## Wo Nachmessung lohnt

src/main/sessions/native-sessions.ts:74–85 bündelt Zwischenstände für 250 ms, speichert dann alle geladenen Einträge. IR-02 muss auch bei hoher Last gelten. Die [ältere Messbasis](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/agent-providers/research/README.md) nennt für 10.000 Sessions rund 821 ms beim ersten und 12 ms beim warmen Zugriff. Das ist ein anderer Stand. Bei großen Beständen kalte Übersicht und Öffnen eines einzelnen Verlaufs separat prüfen.

autopilot/watcher.ts:393 ff. vergleicht Fingerabdrücke vor einer Neulesung. native-automations.ts prüft alle 30 s und räumt den Timer auf. Kein belegter mehrfacher Modellaufruf aus diesen Timern. Für große Repositories, Suchlatenzen und Abbruch, viele parallele Worktrees, längere Workflowketten und gleichzeitig aktive Gäste fehlen vergleichbare Messreihen. Auf demselben Rechner je zehn Läufe gegen main, gleiche Daten, Median, p95, Dateizugriffe und Rückgang nach Fensterschluss festhalten. Die 637.732 von 960.203 Bytes im PR sind die Angabe des Autors nach Oxc-Minifizierung. Kein eigener Budgetlauf und keine Aussage über spätere Chunks.
