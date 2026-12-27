# Testabdeckung und Regressionen

**Die roten CI-Nachweise sind relevant, aber nicht jeder rote Test ist ein bestätigter Produktfehler.** Der wichtigste Gegenbeleg kommt aus den eigenen Proben. Der grüne Webtest für die Terminalübergabe erreicht die Produktionsrichtlinie überhaupt nicht.

## Eigener Lauf unter Windows x64

| Umgebung | Ergebnis | Geprüfte Grenze |
|---|---|---|
| Electron fake, alle 235 Fälle | 234 bestanden, 1 Linux-Fall übersprungen in 19,1 min | App-Prozesse, IPC-Verträge, Board, Fenster, Terminal, Speicher, Suche, Inbox und BPMN. Kein Vertragsfehler am Laufende. Wiederholt Kurz-ID-Warnungen der Ersatzdaten, auch in bestandenen Fällen. |
| Electron real, gefiltert | 11/11 Browser-Host und 1/1 Wiederfinden | Lokale WebContentsView, Absturz, Fokus, Navigation, Trennung, Pixellage, 20 Aufräumzyklen. Korpus 468 Zellen, keine falschen automatischen Treffer oder Vorschläge, mindestens 90 % im stabilen Teilkorpus, 3 mehrdeutige und 21 fehlende Ziele korrekt behandelt. |
| Chromium | 84/84 in 3,1 min | Webtransport, zwei Sprachen, Chat, Team, Git, Markdown, Review und Vorschau. |
| WebKit | 83/84 in 4,6 min | native-inventory.web.mjs:9 bei Codex, 380 × 620, 30 Sekunden beim Klick auf Tools and instructions. Element gefunden, Aktion wartete auf Bedienbarkeit. Isoliert mit einem Worker beide Anbieter je dreimal, 6/6 in 18,7 s. Ursache unbekannt. Erstlauf bleibt rot. |
| Fünf isolierte Vitest-Proben | 5 Beobachtungen, [Protokoll A–E](pruefprotokoll.md) | Reale Geschäftslogik mit kontrollierten Ports. Keine neue Testsuite im Repository. |
| Gezielte vorhandene Unit-Tests | 159/159 in 14 Dateien, drei Worker | Migration, Browser-Tabs, Reanchoring, Workflow-Akteure, native Lebensdauer, Zeitpläne, Übergabe, Register, Speicher und Autopilot. Alle 22 Migrationstests zusammen lokal 1,57 s. |

[Ausgewählte Originalmessungen](../assets/messprotokoll.md). E2E-Fälle 43, 89 und 193 entsprechen den drei in der CI auffälligen Nutzerwegen und bestanden lokal. Fälle 192/193/198 prüfen künstliche automatische Starts, 221 verwendet einen injizierten Frageport. 230 und 231 erreichten die Simulation und die menschliche Abnahme einer veröffentlichten Fassung samt Export. Keine durchgehende Inbox-Fortsetzung am Produktionsport. Keine echte Anmeldung oder Fremdsystemwirkung.

## CI des geprüften Kopfs

[Electron und Pakete](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327) und [Qualität](https://github.com/MichaelKayos/Minimap/actions/runs/49164095287) gehören zu 228513c5b. GitHub nennt in den PR-Metadaten dad4fadd8 als Basis. Der unabhängig abgefragte Merge-Ref c3487b7e70b6b6bd4952e371b78ee4fd35736452 hat die Eltern abb81a62a und 228513c5b. Aus dem Namen eines Checks folgt keine Garantie, dass genau dieser synthetische Merge gebaut wurde.

| Job | Fehler und Gegenprobe | Maßnahme |
|---|---|---|
| [macOS 3/3](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327/job/151239593727) und [Windows 3/3](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327/job/151239593725) | 30-autopilot-start.e2e.mjs:111–118, beim zweiten Start start-failed. Auch am [vorigen Kopf](https://github.com/MichaelKayos/Minimap/actions/runs/49162963785/job/151236031388) unter macOS. | IR-10. Identische ID und Worktree von einem echten Neustart unterscheiden. |
| [Windows 1/3](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327/job/151239593467) | 07-terminal-anhaengen.e2e.mjs:170, kein erneuter Terminalstart nach Helferabsturz. Fall im PR unverändert. | R-03, [terminal/70](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/terminal/issues/70-schreiber-erst-nach-exit-freigeben.md). Keine Lockerung der Exit-Bedingung. |
| [macOS 2/3](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327/job/151239593837) | 14b-felder-teilen-und-vergroessern.e2e.mjs:195, outer-right nicht sichtbar. Änderung der Datei betrifft eine andere Beschriftung in Zeile 140. | IR-16. Geste, Fokus und Koordinaten erfassen. |
| [macOS Node 24](https://github.com/MichaelKayos/Minimap/actions/runs/49164095287/job/151239606562) | JavaScript-Heap während typecheck erschöpft, Exit 134. Damit fehlen nachfolgende Nachweise dieses Jobs. | IR-15. Compilerabschnitte einzeln messen. |
| [Windows Unit-Tests](https://github.com/MichaelKayos/Minimap/actions/runs/49164095327/job/151242290461) | session-migration.test.ts:64 überschritt 5 s bei Übernahme und Rücksicherung. 12.542 bestanden, 27 übersprungen, 1 fehlgeschlagen. Lokal grün. Kein Beleg einer beschädigten Migration. | [agent-providers/09](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/agent-providers/issues/09-migration.md) unter Last mit Messpunkten für Workerstart, Kopie und Rücksicherung prüfen. |

Windows 2/3, macOS 1/3, weitere Electron-Stufen beider Systeme sowie Windows- und Linux-Paket erfolgreich. README-Screenshots übersprungen. Weitere Jobs waren zum letzten protokollierten Abruf noch offen, siehe [Freigabe](release-readiness.md). Der PR-Text nennt 12.517 bestandene und 40 übersprungene Tests eines früheren Laufs. Kein eigener kompletter npm run check, keine aktuelle Gesamt-Coverage, kein eigener Paketbau. Ein Review ohne Implementierung setzt keine Ticketkriterien.

## Was die Konsolidierung an Tests verändert hat

- 605 Testdateien im Diff, davon 507 unter tests/unit, 45 unter tests/web und 34 unter tests/e2e. Die übrigen betreffen u. a. Fakes und Lint. Fünf zusätzliche direkte skip-/skipIf-Zeilen im Textdiff betreffen zwei Windows-Pixelprüfungen, die lokale Claude-Binärdatei und zwei lokale Codex-Proben. Das ist keine Laufzeitanzahl aller parametrisierten Skips.
- 7894adb4e ergänzt startPage vor den Autopilot-Fällen. Die Zusicherung zur Herkunft bleibt erhalten. Der Fehler liegt vor dieser Zusicherung. Ein grüner isolierter zweiter Fall würde die gemeinsame Reihenfolge nicht absichern.
- bb10af24d ersetzt zwei Guard-Spione durch einen registrierten Abbruch und prüft weiter die aktive Datei. Die Prüfung deckt damit mehr echtes Verhalten ab. e8f963b81 ergänzt die Kürzelabstimmung. Mit aktuellem main die Files-Navigation ausdrücklich erneut prüfen.
- 0c95e6077 gibt der SQLite-Leseprobe 15 Sekunden. Die CI erweitert den macOS-Job von 25 auf 45 Minuten und die betreffende Electron-Stufe von 5 auf 12. Das ändert keine App-Latenzgrenze. Aus längeren Zeitlimits folgt keine Leistungsverbesserung.
- Echte Abnahmelücke bei tests/unit/main/adapters/electron/reanchor-corpus.test.ts:163–175. Die negative Seite verlangt zehn Punkte, die positive acht. [design-studio/19](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/design-studio/issues/19-reanchoring.md) nennt zehn und dokumentiert 8,4. Der Electron-Test prüft die Klassifikation. Keine Behauptung, der Merge habe einen vormals strengeren Test abgeschwächt.
- Der Test tests/unit/main/ipc/routes/native-handoff.test.ts:75–85 isoliert die Route. tests/web/native-handoff.web.mjs endet bei der Vorschau. Beides ersetzt keinen Aufruf mit registrierter Richtlinie. Vergleichbar injiziert tests/e2e/build/main.ts:49 den optionalen Inbox-Port. tests/unit/main/sessions/native-automations.test.ts:237 ersetzt gitAction. Die fehlenden Grenzfälle stehen in IR-08, [agent-inbox/13](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/agent-inbox/issues/13-orchestrator-fragen.md) und IR-11.

## Ergänzende Prüfungen

Für den isolierten Vitest-Lauf dienten die Dateifilter session-migration, browser-tabs, native-lifecycle, native-handoff, provider-registry, start-ticket, native-automations, reanchor-corpus, workflows/monitor/actors, autopilot-folders, native-store und native-review jeweils mit der Endung .test.ts. Die künstlichen Diagnosefälle waren davon getrennt.

## Kleinste zusätzliche Regressionsserie

1. Echte App-Zusammenstellung mit Fake-Prozessen, je ein akzeptierter, abgelehnter und während des Starts widerrufener Auftrag pro Ziel. Exakt eine Wirkung zählen.
2. Zwei Fenster, ein Ticket, zwei Arbeitskopien. Native Session verknüpfen, Wächter wecken, extern den Tickettext ändern, Worktree während der Vorbereitung entfernen. Null Starts mit unbekannter Basis.
3. Bei laufendem Schritt stoppen, alten Prozess offenhalten, parallel im zweiten Fenster abgleichen. Nach Exit genau ein bestätigter Neustart.
4. Bei Speicherfehler, geänderter Markdown-Quelle und geschlossenem Studio-Tab den Prozess wechseln. Nutzereingabe wiederfinden, Rechte und alte Entscheidungen verwerfen.
5. Leeres und vorbestehendes Profil im Paket. Unbekannte Version, beschädigte Daten, fehlende Laufzeit, Widerruf, externer Editor und geänderter Git-Index. Keine automatische Rückschreibung in unbekannte Formate.
