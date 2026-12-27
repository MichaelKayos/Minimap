# Ereignisse und Freigabe je Lauf

Integrierter Stand aus [#317](https://github.com/MichaelKayos/Minimap/pull/317) auf `0383e521d` mit [ADR 0040](../../../docs/adr/0040-gefilterte-ereignissicht.md). Der geprüfte gemeinsame Stand ist [279cb9b01](https://github.com/MichaelKayos/Minimap/commit/279cb9b01d1b18f14f4319be7750fba3e545123c).

## Vom Ereignis zur Wirkung

1. Der Board-Wächter ermittelt die erste Momentaufnahme ohne Auftrag. Der bestehende Katalog beschreibt `ticket.created`. Projektkarte und Workflow-Auslöser prüfen über `projectEvent` die Hülle sowie die Umgebung. Die Lesesicht prüft zusätzlich die Berechtigung vor der Auslieferung.
2. Die Karte darf eine Neulesung anfordern. Die Wiedergabe einer Studio-Prüfspur und die Leseoperation `since` besitzen keinen Befehlseingang. Ein Sprung der Ereignisnummer allein ist keine Lücke, weil der Zähler auch fremde Ereignisse umfasst.
3. Nur eine ausdrücklich aktivierte Workflow-Definition kann aus einem passenden Ereignis einen Folgeauftrag ableiten. Auslöser werden nacheinander abgearbeitet. Der Monitor reserviert den Cursor vor dem Start und prüft Version, Zuständigkeit und Rechte erneut. Das Betriebsjournal einer Aktivierung kann verpasste gültige Ereignisse nachholen. Überlappende Seiten zählen dieselbe Meldung nur einmal. Bei abgelaufenem Cursor fordert der Monitor für `ticket.created` eine Aktualisierung des geöffneten Boards an. Er rekonstruiert keine Aufträge aus der Lücke.
4. Vor dem ersten echten Schritt wartet der Monitor auf die Ermittlung der Haupt-Teile. Ohne Freigabe protokolliert die Pflichtprüfung `permission`. Der Monitor nennt die Erweiterung und bietet die Freigabe für diesen Lauf an. Ohne gültige Antwort bleibt die Aufgabe angehalten.

## Migration und Grenzen

Alte Manifeste behalten `intercepts.run` und `intercepts.task` samt Ablehnungsgründen. Keine Umschreibung der Dateien. Installation, Ordnervertrauen, eine Lesefreigabe oder eine frühere Antwort geben keinen Eingriff frei. Nur der angemeldete ausführbare Haupt-Teil kann nach ausdrücklicher Freigabe einen Schritt prüfen. Reine Anzeigen und deklarative Pakete erhalten ausschließlich die Lesesicht.

Die Entscheidung gilt für genau eine Erweiterungsinstanz, Host-Verbindung, Umgebung, Laufkennung und Ebene. Die Aufgabenfreigabe gilt für die Aufgaben dieses Laufs. Nicht auf eine Abzweigung oder einen Neustart übertragbar. Bei einem Wechsel des Hosts, Manifests oder Codes braucht der neue Stand eine neue Freigabe. Die Aufsicht hält bis zu 4096 Anfragen und Freigaben im Speicher. Verdrängung verlangt eine neue Bestätigung. Sie prüft die Zuständigkeit auch nach der Antwort. Das bestehende persönliche Überspringen eines ausgefallenen Prüfers bleibt ein eigener protokollierter Vorgang und erteilt keine Berechtigung.

## Prüfmatrix für testarchitektur/95

| Fall | Laufender Test |
| --- | --- |
| M1 · Ressourcen bei Startfehler | `tests/unit/main/ipc/plugins/define.test.ts` und Architekturvergleich M1 |
| M2 · Nur deklarierte Dienste | `tests/unit/main/ipc/plugins/core-fields.test.ts` |
| M3 · Git über seinen Eingang | `tests/lint/ein-weg-zu-git.test.ts` |
| A1, A2 · Nachlesen und Wiederanmeldung | `tests/unit/extension-host/events.test.ts`, einschließlich zwei Seiten, parallelem Eingang und Abmeldung |
| A3 · Start und Hostwechsel | `tests/unit/main/ipc/plugins/workflow-permission.test.ts` und `extension-host-intercept.test.ts` im selben Ordner |
| A4, A5 · Herkunft und eigenes Feld run | `tests/unit/main/workflows/triggers/event-triggers.test.ts` |
| A6, A7 · Fremder Lauf und zweite Seite | dieselbe Datei, Wartepunkt nach dem Öffnen |
| B1, B2 · Reihenfolge und Abmeldung | `tests/unit/extension-host/activation.test.ts` |
| B3 · Anbieter je Umgebung | `tests/unit/main/ipc/plugins/host-capabilities.test.ts` |

Der Vergleich `node .scratch/architecture/research/plugin-app-core/pruefen.cjs --candidate=<Commit>` braucht die lokale historische Referenz. M3 läuft getrennt als Lint-Test. Die Electron-Journey `jobs/14-ablaeufe-fuer-agenten-entwerfen/ablauf-freigeben-und-ausfuehren` installiert im Prüfprofil eine Laufwache. Vor der Bestätigung ist der Lauf im Journal blockiert, danach wartet er auf die menschliche Entscheidung. Die Prüfung verwendet keine externen Anbieter oder Teamdienste.

## Prüfprotokoll

- [4f099fd94](https://github.com/MichaelKayos/Minimap/actions/runs/51050375073/job/157620692723) · Schnellprüfung meldete `test-main → plugin-host-main` für `intercept.test.ts`. Die gemeinsame Probe ist nach `tests/unit/main/ipc/plugins/workflow-permission.test.ts` umgezogen. Die Architekturgrenzen bleiben unverändert.
- [7cafe9f1a](https://github.com/MichaelKayos/Minimap/actions/runs/51051045713) · Alle drei Linux-Teile und der lokale Schnelllauf meldeten in sechs Testdateien 28 Fehler mit `Cannot read properties of undefined (reading 'checksReady')`. Der gemeinsame Routen-Testaufbau stellt jetzt eine Aufsicht ohne installierte Nutzer-Erweiterungen bereit. Im gezielten Nachlauf bestanden 176 Tests in 20 Dateien.
- [de4edc25c](https://github.com/MichaelKayos/Minimap/actions/runs/51052834566/job/157634326356) · Alle Unit-Tests grün, aber `2 Funktionen über einer Schwelle` in `recheck` und `replay`. Zustimmung und Verarbeitung einer Seite getrennt. 48 Tests in drei Dateien einschließlich des neuen Falls mit überlappenden Seiten bestanden. Der während der Änderungen gestartete lokale Gesamtcheck und das Audit meldeten mit den früheren Abdeckungsdaten vier Befunde in `prepareRecheck`, `recheck`, `applyControl` und `catchUp`.
- [279cb9b01](https://github.com/MichaelKayos/Minimap/actions/runs/51055269095) · Im ersten Versuch scheiterte `token-blocks.test.ts:243` an `#00aa55` statt `#2e86de`. Der unveränderte Test bestand im lokalen Dateilauf (18/18) und im CI-Nachlauf. Die zusammengeführte Linux-Prüfung bestand mit 28.384 Tests, 38 übersprungen und null Funktionen über dem Grenzwert. Auf demselben Commit bestanden alle 14 Architekturvergleiche.
- Unter Windows wählte `--affected=origin/main --list` die ganze erste Electron-Stufe. Nach `npm run build:e2e` bestanden mit `node tests/e2e/run.mjs --stage=fake --shard=1/2` und `2/2` alle 107 und 113 Fälle auf dem Stand vor der Aufteilung von `recheck` und `replay`. Die Linux-CI hat die Electron-Jobs auch danach geprüft.
- Vollständiger lokaler Nachlauf auf `279cb9b01` bestanden. `npm run check` mit sechs Workern und 28.355 bestandenen Tests in 2.943 Dateien, 60 übersprungen. `npm run quality:change -- --base origin/main` ohne neuen Befund in 44 geänderten Dateien.
