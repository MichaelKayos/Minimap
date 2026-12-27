# Session-Migration im isolierten Prüfprofil

Die Freigabe für echte Profile steht auf allen Plattformen aus (ADR 0020, Agent Providers 02). Der normale Einstieg verwendet weiter die JSON-Dateien. Die folgende Paketprobe startet weder Agenten noch Fenster. Sie prüft ausschließlich die Migration und ersetzt die übrigen Paketprüfungen nicht.

1. Im System-Tempordner einen neuen Unterordner mit dem Namen `minimap-qualification-` und sechs bis 64 zufälligen ASCII-Buchstaben oder Ziffern anlegen. Nur synthetische Dateien hineinlegen. Keine Verknüpfungen verwenden.
2. Im Ordner `claude-evidence.json` mit einer Liste bestätigter alter Claude-Bindungen anlegen. Beispiel für ein bekanntes Vorgängergespräch

   ```json
   [{"instance":"a","scope":"local","account":"one","thread":"current","predecessors":["previous"]}]
   ```

   Ohne Nachweise die leere Liste `[]` nehmen. Weitere optionale Eingaben sind `native-sessions.json`, `started-from.json`, `layouts.json`, `workflow.json`, `new-session.json` und lokale Markdown-Vorlagen in `templates/`. Tickets und Anbieteroriginale liest und verändert die Probe nicht. Unklare ID-Kollisionen sperren die Umschaltung. Layouts und Tickets begründen keine Kontobindung.
3. Nur den Ordnernamen in der Umgebungsvariable `MINIMAP_QUALIFICATION` setzen. Das gebaute Minimap-Programm mit `--qualify-session-storage` ausführen. Exitcode 0 meldet eine erfolgreiche oder bereits abgeschlossene Migration, 2 einen unzulässigen Prüfpfad, 1 einen Fehler.
4. Bei Erfolg liegen im Prüfprofil `sessions.sqlite` und ein Ordner `session-backup-…` mit den gesicherten App-Dateien, einer gegebenenfalls zuvor vorhandenen Datenbank, Prüfsumme, Rücksicherungsprobe und geprüftem Zwischenbestand. Die atomare Markierung in der Tabelle `migration` gehört zur Übernahme der Daten in die Zieldatenbank. Erneutes Ausführen übernimmt die Daten kein zweites Mal. Die Datei `session-migration.lock` bleibt liegen. Ihre SQLite-Sperre endet mit der Verbindung.

Die Rücksicherung erstellt immer eine weitere Kopie unter `restored-…` im Sicherungsordner. Sie enthält nur den damaligen Stand. Spätere Änderungen bleiben im aktuellen Profil erhalten. Es gibt keine automatische Wiederaufnahme eines Auftrags und keinen automatischen Austausch des produktiven Profils.

## Weitere Speicher anbinden

Der [Port SessionStorage](../../src/main/ports/session-storage.ts) beschreibt das Register unabhängig vom Speicherort. Ein Adapter kann die Eingabeprüfung, Seitengrößen und Antwortprüfung von `storageClient` nutzen oder den Port direkt implementieren. Nur der [Zusammenbau der Probe](../../src/main/app/qualify-session-storage.ts) wählt den konkreten Speicher. Für einen neuen Adapter die Öffner in der [Konformitätssuite](../../tests/unit/main/adapters/sqlite/conformance.test.ts) ergänzen. Jeder Test braucht einen leeren Bestand, den er nach dem Schließen wieder öffnen kann.

Für den Import aus einem Profil kommt der [Port SessionMigration](../../src/main/ports/session-migration.ts) hinzu. Der Adapter sperrt das Profil, sichert den gelesenen Stand und stellt eine Rücksicherung und einen getrennten Zwischenbestand bereit. Der Ablauf prüft beide vor der Veröffentlichung. Ein Adapter für PostgreSQL müsste die Änderungen samt Migrationsmarke in einer Transaktion veröffentlichen. Bei localStorage müssten konkurrierende Schreiber koordiniert werden und die Veröffentlichung als Ganzes gelingen. Einzelne Schreibvorgänge je Änderung erfüllen den Vertrag nicht.
