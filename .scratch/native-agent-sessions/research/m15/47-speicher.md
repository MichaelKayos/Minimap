# 47 · Speicherentscheidung für Arbeitsstände

**Empfehlung für [47](../../issues/47-speicher-nachweis.md).** SQLite über das in Electron enthaltene node:sqlite mit eigenem Speichervertrag für Arbeitsstände bevorzugen. Die Versuche belegen lokale Transaktionen auf Windows x64. Damit kann Ticket 49 nach Freigabe mit einem lokalen Bestand beginnen. Dies ist keine Freigabe eines Distributionspakets. Die Plattformnachweise und das konkrete M15-Schema bleiben offen. [ADR 0028](../../../../docs/adr/0028-revisionen-und-loeschung.md) gilt unverändert.

## Was tatsächlich geprüft wurde

| Plattform | Paket und Start | Migration und Wiederanlauf |
| --- | --- | --- |
| Windows 11 Pro x64 | Zwei isolierte ASAR-Proben mit Electron 45.7.0, Node 24.23.0 und SQLite 3.54.1. Start aus app.asar mit eigenem Profil, zwei verborgene Fenster und zwei verschiedene Renderer-Prozesse. | Synthetisches Schema von 1 auf 2, Erhalt des Startwerts, Konkurrenz, Prozessabbruch, Sicherung und erneutes Öffnen geprüft. Kein Installer und kein signiertes Minimap-Paket getestet. |
| macOS Apple Silicon | Kein passender Host in dieser Sitzung. | ASAR, tatsächliches Paket, Start, Migration, konkurrierende Schreiber, Abbruch und Wiederherstellung offen. |
| Linux x64 experimentell | Kein passender Host in dieser Sitzung. | Dieselben Fälle offen. Keine Schlussfolgerung aus Windows. |

Vor der jeweiligen Plattformfreigabe denselben Versuch und die späteren M15-Fälle im gebauten Produkt mit isoliertem Profil wiederholen. Laufzeitversion, Architektur, Paketpfad, Ergebnis und Abweichungen protokollieren. Kein Schreiben ins Anwendungspaket. Keine Abhängigkeit von einem als Node gestarteten Electron im ausgelieferten Produkt. Dieser Modus diente nur zum kontrollierten Abbruch eines Testprozesses.

## Versuch und Ergebnisse

1. Im temporären Ordner ein minimales Electron-Programm samt lokalem HTML und Preload in app.asar packen. Eigene Profil- und Datenpfade setzen. Zwei versteckte Fenster melden sich über IPC. Je Fenster schreibt ein Worker mit eigener Verbindung. Sitzungsdaten und vorhandene Minimap-Profile bleiben unberührt.
2. Tabelle events mit Ganzzahl-ID und Text anlegen, Seed schreiben, user_version auf 1 setzen. In BEGIN IMMEDIATE die Spalte who mit Vorgabe seed ergänzen und auf 2 wechseln. Den Seed lesen. WAL, vollständige Synchronisation und begrenzte Wartezeit von fünf Sekunden verwenden.
3. Beide Worker an einer Barriere freigeben. Je 100 Einträge in eigener Transaktion schreiben, Sperre für 100 ms halten. Ergebnis je Durchlauf 1 + 100 + 100 = 201. SQLite serialisiert den Schreibzugriff. Das beweist keinen fachlichen Merge gleichzeitig bearbeiteter Texte. Die Prüfung gegen die Ausgangsrevision in 50 bleibt erforderlich.
4. Eine separate Instanz beginnt eine Transaktion, überschreibt alle Texte mit großen synthetischen Werten und fügt eine Zeile ein. Erst nach dieser Änderung Testmarke schreiben und den eigenen Prozess vor dem Commit hart beenden. Nach erneutem Öffnen bleiben 201 Einträge, der Seed ist unverändert und integrity_check ergibt ok. Kein Stromausfalltest.
5. Weitere 10.000 Zeilen mit je 2.048 ASCII-Zeichen und numerischem Urheber in einer Transaktion anfügen, WAL per Checkpoint leeren. Über die Backup-API sichern. Sicherung in eine neue Datei kopieren, öffnen, Zeilen zählen und Integrität prüfen.
6. Bei geschlossenem Bestand user_version auf 99 setzen, schließen, Hash bilden und nur lesend prüfen. Der SHA-256 der Hauptdatei blieb gleich. Die gesonderte [Konformitätsprüfung des bestehenden Sessionadapters](../../../../tests/unit/main/adapters/sqlite/conformance.test.ts) weist außerdem einen Schreibversuch auf eine neuere Datei als unsupported-version ab. Das ist noch kein M15-Migrationstest.

| Messwert | Lauf 1 | Lauf 2 |
| --- | ---: | ---: |
| Ereignisse vor Sicherung | 10.201 | 10.201 |
| Hauptdatei nach Checkpoint vor zusätzlicher Rechtetabelle | 41.062.400 Byte | 41.062.400 Byte |
| Hinzufügen und Checkpoint | 900 ms | 894 ms |
| Sicherung | 347 ms | 564 ms |
| Kopie, Öffnen, Zählung und Integritätsprüfung | 299 ms | 271 ms |

Zwei Einzelmessungen unter paralleler Rechnerlast sind keine Leistungsschwelle. Rund 39,16 MiB betreffen ausschließlich die Hauptdatei mit diesem Zeilenlayout. Die Werte enthalten weder reale M15-Indizes noch alle temporären Dateien oder Sicherungen.

## Wiederherstellung und Widerruf

Im zweiten Lauf enthielt die Sicherung zusätzlich eine Testfreigabe. Danach wurden Freigabe und erster Eintrag aus der aktiven Datenbank gelöscht. Die isolierte Kopie aus dem Backup enthielt beide wieder. Eine erfolgreiche Integritätsprüfung allein sagt folglich nichts über die heutige Zulässigkeit der Inhalte.

- **49 und 50** benötigen stabile, nicht wiederverwendete IDs, eine Bestandsgeneration und konsistente Sicherungspunkte. Den aktiven Bestand nie direkt durch eine ältere Kopie ersetzen. Unbekannte Formate vor jeder Migration und vor Änderungen an der Journalbetriebsart zurückweisen.
- **51 und 72** behandeln eine Sicherung als isolierte Eingabe. Zuerst gegen den aktuellen vertrauenswürdigen Löschstand und die aktuellen Berechtigungen abgleichen. Alte Freigaben sind keine neue Autorisierung. Löschbelege benötigen höchstens eine inhaltsfreie Kennung und Generation. Sie dürfen keinen Namen enthalten.
- Ist der aktuelle Stand nicht mehr nachweisbar, erfolgt keine automatische Aktivierung. Eine ausdrückliche lokale Wiederherstellung muss die Unsicherheit sichtbar machen und mit gesperrten Agenten-, Export- und MCP-Zugängen beginnen. Keine automatische Indexierung des ungeprüften Bestands. Für externe Kopien gibt es keine Rückrufgarantie.
- Vor der Freigabe Konflikte mit laufenden Schreibern und Wiederanlauf bei unterbrochener Migration prüfen. Bei Fehler bleibt der vorherige Bestand erhalten. Eine Wiederherstellung einzelner Inhaltsrevisionen innerhalb derselben Datenbank bleibt von dieser Rücksicherung getrennt.

## Alternativen und Preis

Ein JSON-Dokument je Stand erleichtert die Sichtprüfung, erfordert aber eigene Koordination für Rechte, offene Beiträge, konkurrierende Fenster und Wiederanlauf. Ein ausschließliches Ereignisarchiv erhöht Aufwand für Projektion, Widerruf und Löschung. Bevorzugt werden aktuelle Fassung, zusammengehörige Revisionen und feste Meilensteine in lokalen Transaktionen. Dafür fallen Schema-, Sicherungs- und Migrationspflege an. Der [bestehende Worker](../../../../src/main/adapters/sqlite/worker.ts) liefert ein Vorbild. Weder sein Sessionschema noch eine Übernahme vorhandener Chatbestände sind Voraussetzung.

[Prüfprotokoll](README.md)
