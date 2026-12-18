# SQLite im gepackten Electron unter Windows

Für [Agent Providers 02](../../issues/02-sqlite.md), 12. Dezember 2026. **Für die Umsetzung des Speicherports unter Windows eignet sich das eingebaute `node:sqlite`.** Der Versuch belegt die Funktion im isolierten Electron-Paket. Die Abnahme des vollständigen Minimap-Pakets, macOS arm64 und Linux stehen aus.

## Aufbau

Aus dem Stammverzeichnis mit installierten Projektabhängigkeiten unter Windows starten. Alternativ als erstes Argument das Stammverzeichnis eines anderen Checkouts mit den Projektabhängigkeiten angeben.

```powershell
node .scratch/agent-providers/research/sqlite/run.mjs
```

[run.mjs](run.mjs) erzeugt eine temporäre Kopie des lokalen Electron-Pakets mit eigener EXE, `resources/app.asar` und eigenem Nutzerprofil nach dem [Paketverfahren von Electron](https://www.electronjs.org/docs/latest/tutorial/application-distribution). [main.cjs](main.cjs) prüft den Paketmodus im Hauptprozess. [storage.cjs](storage.cjs) verwendet nur synthetische Daten. Es sind weder Minimap-Profile noch Modellzugänge erforderlich. Der Prozess erzeugt zwei unsichtbare Fenster. Deren IDs dienen als Kandidaten für dieselbe Reservierung. Ein echter IPC-Durchlauf über Benutzeraktionen bleibt offen.

## Beobachtungen

[Erste Messung](messung-1.json) unter Windows x64 Build 26300, Intel Core Ultra 9 185H, Electron 45.7.0, eingebettetem Node 24.23.0 und SQLite 3.54.1. Die Maschine führte parallel andere Aufgaben aus. Ein Register mit 10.000 Sessions und je zehn kurzen, absichtlich ähnlichen Nachrichten belegte nach dem Checkpoint einschließlich FTS5 54.935.552 Bytes. Das ist keine Größenprognose für echte Gespräche.

| Versuch | Ergebnis |
| --- | --- |
| Konkurrenz mit zwei Verbindungen im [WAL-Modus](https://sqlite.org/wal.html) | Leser sah nur bestätigte 10.000 Sessions. Zweiter Schreiber erhielt SQLITE_BUSY (5). Nach Rollback gelang die Übernahme. |
| Zwei Worker mit eigenen Verbindungen | Das bedingte UPDATE reservierte dieselbe Session genau einmal. Eine lokale Datenbanksperre belegt keinen exklusiven Zugriff auf externe Agenten. |
| Abbruch einer Migration | Nach Änderung von Schema, 100.000 Nachrichten und user_version stoppte der Elternprozess ausschließlich seinen Testprozess vor COMMIT. 40.759.192 Bytes im WAL. Nach Neustart altes Schema, alle Nachrichten und FTS konsistent. Die anschließende Schemamigration gelang. |
| Sicherung und Wiederherstellung | SQLite-Backup in 613 ms. Separate Rücksicherung auf Version 1 nach Migration auf 2. Integritätsprüfung, 10.000 Sessions und 10.000 Volltexttreffer bestätigt. |
| Warme erste Seite mit 100 Zeilen | Zehn Aufrufe, 0,10 bis 0,60 ms. Keine IPC- oder Renderzeit enthalten. |
| Zehn FTS5-Zählungen | Median 1,11 ms, Maximum 316,79 ms. Ein einzelner Ausreißer überschritt 100 ms. Das ist keine Messung des UI-Filters aus Q100. |
| Vollscan über 100.000 Nachrichtentexte | Im Hauptprozess drei Aufrufe mit 140 bis 166 ms Dauer. Größte Lücken eines 5-ms-Timers je Lauf zwischen 158 und 168 ms. Mit separatem Worker 125 bis 181 ms Lücke, beim initialen Aufbau bis 403 ms. |

Die [Wiederholung](messung-2.json) bestätigte alle Funktionsprüfungen. Die zehn FTS5-Abfragen lagen bei 0,78 bis 1,27 ms. Das Backup dauerte 7,62 Sekunden. Auch mit ausgelagertem Scan erreichte eine Timerlücke 191 ms. Das spricht für sichtbaren Fortschritt bei der Sicherung und gegen eine pauschale Zusage zur Antwortzeit. Im ersten Durchlauf scheiterte das Entfernen der temporären Paketkopie nach Ausgabe der Ergebnisse. Der zweite Durchlauf mit verzögerter Freigabe und asynchronem Aufräumen endete mit Exit-Code 0.

## Konsequenz für die Implementierung

Einen langlebigen Worker hinter einem asynchronen Speicherport erproben, Seiten statt ganzer Historien laden, Schreibvorgänge über eine Warteschlange serialisieren und die Wartezeit bei belegten Sperren begrenzen. Die Messung belegt deutliche Verzögerungen unter Last auch mit Workern. Für Q100 die vollständige IPC- und Anzeigezeit zusätzlich auf einem ruhenden Referenzgerät messen. Einen einzigen Worker wiederverwenden und separat gegen die hier verwendeten frisch gestarteten Worker messen.

Für die echte Migration fehlen die Prüfung des JSON-Imports, Überlast mit langen individuellen Gesprächsinhalten, Stromausfall, beschädigte und neuere Formate, voller Datenträger, gleichzeitige Sicherung bei laufenden Schreibvorgängen und Wiederherstellung im ausgelieferten Minimap-Paket. Die beiden Fenster haben keine produktive Benutzeroberfläche ausgeführt.
