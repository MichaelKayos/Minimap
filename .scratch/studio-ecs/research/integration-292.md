# Gemeinsamer Stand von Studio und Erweiterungs-Host

22. Dezember 2026 · [Implementierungsplan](../specs/autopilot.md) · [Architektur](../../architecture/specs/plugin-app-core.md) · [Vorheriger Abgleich](blocker-292.md)

## Was sich ausprobieren lässt

1. **Projektkarte → Design Studio → Nah → Ticket 19 → Im Studio öffnen.** Die Projektkarte erhält die Komponente über das aktive Studio. Ohne den Beitrag bleibt die Karte bedienbar. Mit deaktivierten Assistenten stehen die lokalen Vorlagen weiter zur Verfügung.
2. **Studio → Produktmodell → Laufzeiten.** Die Ansicht lädt einen Stand für das aktuelle Projekt. Anbieter und tatsächlich beobachtete Instanzen sind getrennt. Nach einem Dateiwächter filtern, einen Verbraucher wählen und die weiteren aktiven Verbraucher derselben Quelle vergleichen. Aktualisieren erneuert die Ansicht. Eine neue Suche oder ein Projektwechsel verwirft die Auswahl. Weder Prozessargumente noch Ordnerpfade, private Filterwerte oder Meldungsinhalte werden übertragen.
3. **Markierungsregel → Quellen prüfen.** Genau drei lokale Dateien werden bei dieser Aktion neu gelesen. Code, Test und Ticket erhalten getrennte Fundstellen mit Projektpfad, Zeile und Version. Ohne eindeutige Stelle bleibt eine Lücke. „Erneut prüfen“ vergleicht mit dem letzten Stand dieser Ansicht. Ein Testquelltext belegt keinen erfolgreichen Lauf. Es gibt keinen Upload und keine automatische Änderung am Modell.
4. **Workflows.** Auslöser und Wartepunkte verwenden die Auswahl im Diagramm. Die Vorschau zeigt Namen der Katalogereignisse oder Zeiteinstellungen. Sie erteilt keine Startfreigabe. Die Filterwerte bleiben im Workflow.

### Live-Prüfung mit isoliertem Profil

In der Windows-App zeigte die Suche nach „workflow“ zwei aktive Verbraucher desselben Wächters. Nach der Wahl von `workflow.config` war `workflow.board` in dessen Details sichtbar. Bei 460 Pixeln lagen Liste und Details untereinander, bei 839 Pixeln nebeneinander. In beiden Fällen entsprach die Inhaltsbreite der verfügbaren Breite. Die gemeinsame Darstellung für Workflow-Umfang und Signale liegt in einer CSS-Datei.

![Gemeinsamer Wächter](../issues/assets/15-inventar-1.png)

Das Testprojekt enthielt Kopien der drei geprüften Dateien und der Studio-Spezifikation. Nach einer lokalen Änderung der Markierungsregel zeigte die wiederholte Prüfung „Geändert“ für den Code und „Unverändert“ für Test und Ticket. Das Live-Profil war mit keiner Session verbunden.

![Fundstellen der Markierungsregel](../issues/assets/27-rekonstruktion-1.png)

## Integrationsbasis und Nachweis

| Stand | Aufgabe |
| --- | --- |
| `8e3ebc997c48a5c0bc8a109a949b5a1f7e22e720` | Vorheriger Draft, Rückvergleich für die Funktionsprüfung |
| `5e353b026cb4c2d22dc2a75ec08561498360ba76` | main einschließlich #289 und #304. Die offenen PRs #280, #79, #72 und #163 sind getrennt geblieben. |
| `201fbb48b14a1b20ad41c923cd1ffa4ed5939459` | Zusammenführung der beiden Eltern in #292, Aktivierung und Anbieterwahl, erste Studio-Sichten |
| `d4f494b96bc84be7546f3420af47bef95fe21efa` | Getrennte Zugänge zu Git, Studio, Laufzeitdaten und Assistenten. Prüfung des Zielprojekts vor dem Eingriff und der Berechtigung vor Übernahme einer Antwort |
| `f102514c1e66cc4f638f80e10d62f7e67612b2de` | Auswahl der internen Dienste, optionale Beiträge und Startumfang |
| `5c0f7b60e94605698243cb078016d11016e2d156` | Seitenleiste und Dokumenttexte ohne Abhängigkeit von der Studio-Oberfläche |

Die 48 Konfliktdateien lassen sich mit `git diff --name-only --diff-filter=U` während des Zusammenführens oder mit `git merge-tree --write-tree --name-only --no-messages 8e3ebc997 5e353b026` rekonstruieren. Jede Datei fällt unter genau eine der folgenden Zuständigkeiten.

| Dateien | Verantwortung |
| --- | --- |
| docs/architecture.md, docs/howto/neue-kern-erweiterung.md und packages/extension-api/types/shared/workflow/model.d.ts | Rezept und Architektur gemeinsam aktualisieren. Die frühere generierte Datei entfällt mit dem kleineren Typenpaket aus main. |
| src/extension-host, extension-host.ts, extension-events.ts und extension-host.test.ts | Erweiterungen 45/48. Reihenfolge, Filter, Abmeldung und Pflichtprüfung über den Hostwechsel erhalten. |
| Übrige Dateien unter src/main, tests/unit/main und src/shared/contract/index.ts | Erweiterungen 46/47 und Prozesse 15. Aktivierte Haupt-Teile, privater Git-Zugang, Systemmonitor, Freigabe für Vorschläge und Import aus #304 gemeinsam verdrahten. |
| src/renderer, übrige Dateien unter src/shared, tests/unit/shared und tests/e2e | Erweiterungen 49. Ribbon, Menü, Einstellungen, Übersetzungen und Tests behalten Projektkarte und Import. Die Projektkarte erfordert keine aktive Studio-Seite. |

## Fachlicher Prüfweg

- `node .scratch/architecture/research/plugin-app-core/pruefen.cjs --candidate=$(git rev-parse HEAD)` vergleicht den gemeinsamen Stand mit der historischen Referenz. M1 ist die historische Startfehlerprobe. M2 prüft die tatsächliche Auswahl der Dienste. A1–A7 und B1–B3 prüfen Nachlesen, Wiederholung, Herkunft, Pflichtprüfungen, Reihenfolge, Abmeldung und Anbieterwahl. Die CI verwendet die unabhängigen Modulprüfungen ohne fremde Commits.
- `tests/unit/main/ipc/plugins/core-fields.test.ts` und `system-monitor.test.ts` prüfen getrennte, verschachtelte Dienste. `tests/lint/ein-weg-zu-git.test.ts` und die Zonen prüfen die Importwege. Ein freigegebener Dienst bleibt ein gemeinsames Objekt. Die Auswahl ist kein Schutz vor beliebigem Code im selben Prozess.
- `tests/unit/main/page/ecs-events.test.ts` und `tests/unit/shared/extension-api/event-view.test.ts` prüfen doppelte und verspätete Meldungen, Lücken, Projektauswahl und Widerruf. Im Produkt aktualisiert die Projektkarte den Stand. Ein erneutes Öffnen liest die Quelle vollständig neu.
- `tests/unit/main/environment/watch-hub.test.ts`, `tests/unit/main/page/runtime-inventory.test.ts`, `ModelInventory.test.ts` und `ModelEvidence.test.ts` prüfen die Verbraucher, den Filterwechsel und den Standvergleich.

## Prüfprotokoll

Die unabhängigen Tests laufen mit den Fakes des Projekts. Am Windows-Build bestanden die drei Electron-Journeys `mcp-extensions-ueber-http`, `projektkarte` und `leiste-anpassen`. Der Test mit dem MCP-Client belegt den vorhandenen lokalen Erweiterungszugriff. Er belegt keine allgemeine ECS-API über MCP oder CLI. Die Typen des veröffentlichten Pakets bleiben auf der bisherigen Erlaubnisliste.

| Früherer Lauf | Befund und Korrektur |
| --- | --- |
| Lokaler Gesamtcheck während der Zusammenführung | `compose.ts:490 max-lines (406/400)`. 24.258 Tests bestanden, 60 übersprungen. Drei fehlgeschlagene Tests betrafen Registrierung, Ordnerprüfung und Monitorstart. Zwei Testdateien waren während des Laufs von studio nach page verschoben worden. Die betroffenen Tests wurden an den fertigen Pfaden wiederholt. |
| [201fbb48b](https://github.com/MichaelKayos/Minimap/actions/runs/50968098472) | `Unused type exports: InventoryEntry`. Der interne Typ bleibt im Modul. Acht Importwege aus dem gemeinsamen Stand wurden auf die jeweiligen Einstiege oder Registrierungen umgestellt. |
| [d4f494b96](https://github.com/MichaelKayos/Minimap/actions/runs/50969224622) | Der Einstieg lag mit 965.461 Bytes über 962.060 Bytes. Der Live-Bereich bleibt beim Start verfügbar. Die Berechnung der Ansagen für Terminals lädt erst mit der Session. Die Messung danach ergab 958.508 Bytes. Die Prüfung zur Leistenanordnung berücksichtigt die Projektkarte vor Import. |
| [5c0f7b60e](https://github.com/MichaelKayos/Minimap/actions/runs/50972647958) | Die Proben ohne Monitor, PR-Ansicht und Studio fanden direkte Bezüge. Die Typenprüfung erkannte einen unerwünschten Import in der SDK-Deklaration. Die Ordnerwahl im MCP-Test lief ins Zeitlimit. Die Projektion liest freigegebene Funktionen nun erst bei Zugriff. Der Bindungstest ersetzt eine Funktion nach der Registrierung. |
| `7b40d04a998dd0a21a0c31c61f70d8e3bade6881` | [Nachlauf](https://github.com/MichaelKayos/Minimap/actions/runs/50974660110). Alle acht Entfernungsproben bestanden. Fallow meldete drei Befunde in ModelInventory, WorkflowObjects und importDraft. Nach Aufteilung der Vorlagen und Ergänzung des Tests für den Entwurfswechsel bestand die Prüfung. |
| `f14ae56d15455b2f3cc2bcc62d38d39f406d0625` | [CI bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50976425826). 24.325 Tests bestanden, 30 übersprungen. Null Funktionen über den Schwellen. Alle drei Electron-Gruppen unter Linux, der Build mit Budget, Lint, Typen und acht Entfernungsproben bestanden. Die 14 Gegenproben am selben Commit ergaben keine Abweichung. |

Unter Windows bestanden im Nachlauf des schnellen Checks 17.541 Tests, 49 wurden übersprungen. Typprüfung, Lint, Build und Startbudget bestanden im lokalen Gesamtcheck. Der Einstieg lag dort bei 958.923 von 962.060 Bytes.

Die Einzelmessung mit nur drei UI-Testdateien bestand mit zwölf Tests und verfehlte erwartungsgemäß die globalen Schwellen für shared und main/ports. Das frühere Änderungsaudit nutzte teils geschätzte Abdeckung. Maßgeblich für den Produktstand ist die vollständige Messung oben. Der anschließende Layouttest für die vier Studio-Komponenten bestand mit 13 Tests. Eine manuelle Prüfung mit Screenreader und der Pakettest auf allen Betriebssystemen sind nicht enthalten.

Im zweiten lokalen Gesamtcheck bestanden 24.286 Tests, 60 wurden übersprungen. Der eine Fehler war `EnvironmentView.drawer.test.ts:94`, Zeitlimit 5.000 ms. Im isolierten Nachlauf bestanden alle 16 Tests dieser Datei. Der betroffene Fokusfall dauerte 1.438 ms.

Der Gesamtcheck hatte den später hinzugekommenen Test für die Übernahme eines Entwurfs noch nicht erfasst. Das Änderungsaudit meldete für `importDraft` 0 % Abdeckung. Die Abdeckungsdateien beider Läufe wurden mit `istanbul-lib-coverage` zusammengeführt. Mit dieser Messung bestand `npm run quality:change -- --base origin/main` für alle 670 geänderten Dateien. Die CI für f14ae56d1 prüfte den gesamten Stand unabhängig davon.

## Offene Arbeiten

Zur Prüfung vorgelegt sind erweiterungen/45–47, prozesse-und-zusammenbau/15 und testarchitektur/94. Bei 48 fehlt der Nachweis über zehn komplette Hostwechsel. Bei 49 sind noch Aktivierungsstatus und Fokus im Fenster zu prüfen. Keine dieser Änderungen schließt ein Ticket.

Die Prüfungen 13 und 14 bleiben zur persönlichen Abnahme offen. Vor einer produktiven Automatisierung brauchen wir die ausdrücklich erteilte Laufberechtigung einschließlich Migration alter Manifeste (51) und den gemeinsamen Nachweis 95. Bestehende ausführbare Erweiterungen erhalten durch die neue Lesesicht keine zusätzlichen Rechte. Die Anzeige stellt keine Eingriffsfunktion bereit. Ticket 05 enthält bislang nur den Leseweg zur Projektkarte.

Danach fehlen bei 07 weitere Abo-Arten und Timer, bei 15 der Sprung zur historischen Quelldatei und bei 18 die Freigabe und Wiederaufnahme aus dem Modell. 27 und 28 haben einen lokalen Referenzfall. Eine allgemeine agentische Projektrekonstruktion, ein dauerhafter Vergleich über Neustarts und Export bleiben offen. Die gemeinsame Teamübergabe und Abnahmekopien warten weiter auf ihre produktiven Dienste.
