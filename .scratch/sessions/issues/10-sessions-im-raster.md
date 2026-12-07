# 10: Sessions im Raster

**Früher:** `session-app/21`

**What to build:** Das Raster zeigt alle Sessions der Umgebung als Kacheln, mit Titel, Model, letzter Aktivität und letzter Nachricht. Hier entsteht der **JSONL-Leser**, der einzige Baustein mit automatischen Tests. [Spezifikation](../specs/session-app.md) Abschnitt 2, 3.1, 3.2, 5.2 und 5.3.

**Blocked by:** app-rahmen/03 (Startseite und Umgebung öffnen)

**Status:** resolved

- [x] Titel, Arbeitsordner und letzte Aktivität kommen aus Agent SDK `listSessions`
- [x] Es zählen nur Sessions, deren Arbeitsordner in der Umgebung liegt, auch in Unterordnern
- [x] Model und letzte Nachricht kommen aus dem JSONL-Leser; die Dateien in `~/.claude/projects/` werden mit chokidar beobachtet, Änderungen erscheinen live
- [x] Der JSONL-Leser ist fehlertolerant: kaputte oder unbekannte Zeilen brechen nichts ab, fehlende Felder zeigt die Oberfläche als „–“
- [x] Vitest-Tests für den JSONL-Leser mit echten Beispielzeilen
- [x] Reihenfolge nach Startzeit, älteste zuerst; „＋ Neue Session“ bleibt hinten
  > **Überholt durch [Raster nach Status sortieren](23-raster-nach-status-sortieren.md):** Die Reihenfolge richtet sich jetzt nach dem Status, die Startzeit entscheidet nur innerhalb eines Status.
- [x] Mehrere Spalten, Zahl passt sich der Fensterbreite an (Mindestbreite etwa 240 px)

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau mit Unit-Tests und in der gebauten App; Live-Änderungen mit getrenntem Test-Home.
- Bekannte Grenze: Wird `~/.claude/projects/` bei laufender App gelöscht und neu angelegt, kommen neue Angaben zu Model und letzter Nachricht erst nach einem Neustart an.
