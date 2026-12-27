# Migration und Messung

## Kompatibilität

**Q90 · ID-Bestand** — Eindeutige gültige Claude-IDs übernehmen, neue Sessions erhalten eigene UUIDs. Konflikte und Vorgänger nach /clear oder /bg über qualifizierte Aliase auflösen. Keine automatischen Änderungen an Tickets.

**Q91 · Ticketformat** — sessions bleibt eine einfache Liste von Minimap-IDs. Keine Profile, Konten oder lokalen Pfade ins Frontmatter aufnehmen.

**Q92 · Team** — Fremde Referenz ohne hiesige Bindung als lokal nicht verfügbar anzeigen. Keine Zuordnung anhand von Titel oder Pfad erraten. Freigegebener Kontext kann getrennt vorliegen.

**Q93 · Verschwinden** — Verfügbar, vorübergehend nicht erreichbar, nach vollständiger erfolgreicher Suche fehlend, bestätigt gelöscht und lokal vergessen unterscheiden. Fehlgeschlagene oder unvollständige Seiten löschen keine Einträge.

## Ablauf und Rückweg

1. App-Version und Format getrennt prüfen. [Native Daten](../../../src/main/sessions/native-store.ts), started-from.json, Layouts, Vorlagen und Altverweise mit Valibot lesen. Fehlende, unlesbare, beschädigte und neuere Formate einzeln behandeln. Keine neuere Datei überschreiben. Quelldaten und vorhandene Datenbank sichern.
2. Unter exklusiver Migrationssperre in einem vorbereiteten Bestand Identitäten und Aliase zuordnen. Native UUID, Konto, Thread, Arbeitsordner, bestätigte Optionen, Turn- und Ereignisfolgen erhalten. Bei uneindeutiger Kollision getrennt halten und Verweis sperren. Nur unmarkierte Einträge aus einem belegten Claude-Altformat erhalten die alte Vorgabe.
3. Anzahlen, Beziehungen, Historien und Auflösbarkeit vergleichen. Bei Abweichung keine Umschaltung. In einer Transaktion erfolgreichen Formatstand markieren. Ein Neustart nach Abbruch muss denselben Bestand ergeben. Kein doppeltes Schreiben in JSON und SQLite.
4. Vor dem ersten produktiven Start Rückweg mit einer Kopie proben. Bei Fehler Altbestand und Diagnose verfügbar halten. Bei späterer Wiederherstellung neuere lokale Daten sichern und mögliche Verluste anzeigen. Keine aktive Freigabe, Nachricht oder Laufzeit aus dem Backup ausführen.
5. Tests mit anonymisierten Daten vor und nach nativen Sessions, mehreren Fenstern, fehlender CLI, fremden Ticketverweisen, Aliaswechsel, identischen externen IDs in zwei Profilen und Abbruch zwischen jedem Schritt. Die ursprünglichen Markdown-Dateien bytegleich vergleichen.

## Messvertrag

**Q100 · Zielwerte** — Zusatzaufwand beim Start unter 100 ms gegenüber der Basis, gespeicherte Übersicht unter 250 ms, Filter über 10.000 Einträge unter 100 ms. Keine Modellaufrufe im Leerlauf, geteilte Erkennung, seitenweises Nachladen, begrenzte Caches und unabhängige Fehlerpfade.


Vor dem Umbau Paketstand, Referenzgerät, Betriebssystem, Datenmenge und Messpunkte dokumentieren. Kalte und warme Läufe getrennt wiederholen, Median und langsamere Läufe ausweisen. Zeitmessungen ergänzen die deterministischen Tests für Aufrufzahlen, Timer, Seiten und Abonnements. Die Zielwerte sind noch keine Messergebnisse.
