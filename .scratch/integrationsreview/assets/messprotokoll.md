# Auszug aus den lokalen Prüfläufen

Originale Messzeilen und ausgewählte Fallmeldungen ohne Profilpfade. Reihenfolge der Prozessmessung in bench je Zeilenpaar ist Durchgang, Millisekunden bis Projektknopf und Kachel, dann Arbeitssatz in KiB, CPU-Prozent und Prozesszahl. long zählt zusätzliche Nachrichten. Die Zeilen der Vitest-Proben sind Istwerte.

```text
### fake
MESSUNG10 {"frame":111,"terminal":123}
MESSUNG08 {"floodSeconds":1.345,"longtaskSupported":true,"uiLongestTaskMs":0,"uiTasksOver50":0,"mainMaxDelayMs":177,"mainP99Ms":110,"ipcDataPerSecond":114,"ipcDataTotal":165,"echoMedianMs":4,"echoMaxMs":360}
MESSUNG12 {"large":{"columns":3,"tiles":22,"visible":8,"narrowest":510,"shownColumns":97,"shownRows":9.1,"liveHeight":91,"cellHeight":15},"small":{"columns":2,"tiles":22,"visible":3,"narrowest":429,"shownColumns":81,"shownRows":9.5,"liveHeight":95,"cellHeight":15},"main":{"mainMaxDelayMs":31,"mainP99Ms":26}}
  ok  43 tests\e2e\fake\07-terminal-anhaengen.e2e.mjs:170:33 › Minimap mit dem Beispielprojekt Nordlicht › hängt nach einem Absturz des Helfers und bestätigtem Prozessende automatisch wieder an (terminal/70) (5.1s)
  ok  89 tests\e2e\fake\14b-felder-teilen-und-vergroessern.e2e.mjs:195:5 › Minimap mit dem Beispielprojekt Nordlicht › Felder teilen und schließen (app-rahmen/38) › am äußeren Rand: Spalte über die ganze Höhe, Zeile über die ganze Breite (1.6s)
MESSUNG42 {"floodMegabytes":5,"floodSeconds":0.535,"longtaskSupported":true,"uiLongestTaskMs":0,"uiTasksOver50":0,"mainMaxDelayMs":25,"mainP99Ms":25,"ipcDataPerSecond":92,"ipcDataTotal":59,"echoMedianMs":2,"echoMaxMs":138}
MESSUNG42-NEULADEN {"shellAfterReloadMs":692}
MESSUNG42-ENDLOS {"seconds":15,"longestTaskMs":0,"tasksOver50":0,"mainMaxDelayMs":35,"mainP99Ms":31,"ipcDataPerSecond":69,"echoCount":62,"echoMedianMs":11,"echoP95Ms":50,"echoMaxMs":54,"stopAfterCtrlCMs":132,"rendererHeapMb":[22,44],"memoryBefore":{"mainRssMb":171.4,"mainHeapMb":25.4,"byType":{"Browser":171.4,"GPU":195.2,"Utility":214.9,"Tab":167.4}},"memorySamples":[{"mainRssMb":175.9,"mainHeapMb":28,"byType":{"Browser":175.9,"GPU":195.3,"Utility":218.1,"Tab":224.7}},{"mainRssMb":171.8,"mainHeapMb":32.9,"byType":{"Browser":171.8,"GPU":181.9,"Utility":219.5,"Tab":268.5}},{"mainRssMb":177.1,"mainHeapMb":30.1,"byType":{"Browser":177.1,"GPU":181.1,"Utility":221.4,"Tab":268.8}},{"mainRssMb":176.6,"mainHeapMb":27.1,"byType":{"Browser":176.6,"GPU":183.3,"Utility":222,"Tab":277.8}},{"mainRssMb":175.9,"mainHeapMb":33.5,"byType":{"Browser":175.9,"GPU":183.3,"Utility":226.8,"Tab":278.3}},{"mainRssMb":177.5,"mainHeapMb":30.2,"byType":{"Browser":177.5,"GPU":183.3,"Utility":233.3,"Tab":278.2}}],"memoryDuring":{"mainRssMb":177.7,"mainHeapMb":27.9,"byType":{"Browser":177.7,"GPU":183.3,"Utility":232.7,"Tab":278.4}}}
  ok 192 tests\e2e\fake\30-autopilot-start.e2e.mjs:87:5 › Minimap mit dem Beispielprojekt Nordlicht › Start ohne Klick › startet ein Ticket ohne Klick im neuen Worktree und schreibt stage und sessions: nur in dessen Kopie (3.6s)
  ok 193 tests\e2e\fake\30-autopilot-start.e2e.mjs:111:5 › Minimap mit dem Beispielprojekt Nordlicht › Start ohne Klick › automatisch gestartete Session im Raster: die Herkunft trägt „automatisch“ (always-on-agents/06) (6.2s)
  ok 198 tests\e2e\fake\31-autopilot-waechter.e2e.mjs:93:5 › Minimap mit dem Beispielprojekt Nordlicht › Wächter des Autopilots › holt beim Öffnen das Ticket aus „Bereit“ ohne Klick und startet es im neuen Worktree (4.6s)
  ok 221 tests\e2e\fake\44-agent-inbox-autopilot.e2e.mjs:31:3 › Minimap mit dem Beispielprojekt Nordlicht › hält einen bekannten Autopilot-Lauf an und setzt ihn aus der Inbox mit der Antwort fort (4.5s)
  ok 230 tests\e2e\fake\46-workflows-simulation.e2e.mjs:18:3 › Minimap mit dem Beispielprojekt Nordlicht › Workflows: von der leeren Fläche über zwei Aufgaben bis zur simulierten Überarbeitung (4.0s)
  ok 231 tests\e2e\fake\47-workflows-monitor.e2e.mjs:12:3 › Minimap mit dem Beispielprojekt Nordlicht › Workflows: veröffentlichte Fassung freigeben, menschlich abnehmen und im Monitor abschließen (4.2s)
  1 skipped
  234 passed (19.1m)
E2E (fake) abgeschlossen: 234 Fälle bestanden, 1 übersprungen.
### guest
  11 passed (2.6m)
E2E (real) abgeschlossen: 11 Fälle bestanden, 0 übersprungen.
### anchor
  1 passed (25.5s)
E2E (real) abgeschlossen: 1 Fälle bestanden, 0 übersprungen.
### web
Vorschau (ms) 159.0.8154.6 Pegelbuch.md [51,37,37,35,37,29]
Vorschau (ms) 159.0.8154.6 1000-Zeilen.md [74,53,70,55,52,51]
Reader (ms) 159.0.8154.6 [{"run":1,"open":628,"source":219,"read":56,"large":112},{"run":2,"open":85,"source":52,"read":51,"large":89},{"run":3,"open":64,"source":38,"read":40,"large":81},{"run":4,"open":84,"source":67,"read":39,"large":85},{"run":5,"open":52,"source":39,"read":38,"large":93},{"run":6,"open":62,"source":33,"read":47,"large":98}]
  ok 43 [chromium] › tests\web\native-extensions.web.mjs:3:3 › claude · Server und Werkzeug getrennt freigeben, Ergebnis bewusst übernehmen (3.3s)
  84 passed (3.1m)
### webkit
Vorschau (ms) 27.2 Pegelbuch.md [178,125,143,141,124,118]
Vorschau (ms) 27.2 1000-Zeilen.md [200,152,136,137,153,149]
Reader (ms) 27.2 [{"run":1,"open":1430,"source":568,"read":127,"large":241},{"run":2,"open":101,"source":103,"read":101,"large":196},{"run":3,"open":127,"source":101,"read":124,"large":270},{"run":4,"open":159,"source":164,"read":121,"large":237},{"run":5,"open":128,"source":145,"read":149,"large":266},{"run":6,"open":143,"source":141,"read":132,"large":282}]
  ok 43 [webkit] › tests\web\native-extensions.web.mjs:3:3 › claude · Server und Werkzeug getrennt freigeben, Ergebnis bewusst übernehmen (3.4s)
    Test timeout of 30000ms exceeded.
  1 failed
  83 passed (4.6m)
### retry
  6 passed (18.7s)
### vit
vorher completed
danach unknown false
Speicherstand [ { tabs: [], active: 0, draft: null } ]
parallel 2
### long
0 [
  { name: 'Nodes', value: 500 },
  { name: 'TaskDuration', value: 0.041418 },
  { name: 'JSHeapUsedSize', value: 14139016 }
]
25 [
  { name: 'Nodes', value: 2750 },
  { name: 'TaskDuration', value: 0.648166 },
  { name: 'JSHeapUsedSize', value: 19658568 }
]
50 [
  { name: 'Nodes', value: 5000 },
  { name: 'TaskDuration', value: 1.430381 },
  { name: 'JSHeapUsedSize', value: 25180172 }
]
75 [
  { name: 'Nodes', value: 7250 },
  { name: 'TaskDuration', value: 2.408493 },
  { name: 'JSHeapUsedSize', value: 22325280 }
]
100 [
  { name: 'Nodes', value: 9500 },
  { name: 'TaskDuration', value: 3.607883 },
  { name: 'JSHeapUsedSize', value: 24293072 }
]
### bench
0 8762 11077
[ 888696, 1.3729396281926276, 5 ]
1 8216 10240
[ 869836, 0.6743674586137283, 5 ]
2 8992 11082
[ 879828, 0.7979476685066854, 5 ]
```
