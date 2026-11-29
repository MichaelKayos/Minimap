# 21: Sessions im Raster

**What to build:** Das Raster zeigt alle Sessions der Umgebung als Kacheln, mit Titel, Model, letzter Aktivität und letzter Nachricht. Hier entsteht der **JSONL-Leser**, der einzige Baustein mit automatischen Tests. [Spezifikation](../spec.md) Abschnitt 2, 3.1, 3.2, 5.2 und 5.3.

**Blocked by:** 20 (Startseite und Umgebung öffnen)

**Status:** ready-for-agent

- [ ] Titel, Arbeitsordner und letzte Aktivität kommen aus Agent SDK `listSessions`
- [ ] Es zählen nur Sessions, deren Arbeitsordner in der Umgebung liegt, auch in Unterordnern
- [ ] Model und letzte Nachricht kommen aus dem JSONL-Leser; die Dateien in `~/.claude/projects/` werden mit chokidar beobachtet, Änderungen erscheinen live
- [ ] Der JSONL-Leser ist fehlertolerant: kaputte oder unbekannte Zeilen brechen nichts ab, fehlende Felder zeigt die Oberfläche als „–“
- [ ] Vitest-Tests für den JSONL-Leser mit echten Beispielzeilen
- [ ] Reihenfolge nach Startzeit, älteste zuerst; „＋ Neue Session“ bleibt hinten
  > **Überholt durch [Raster nach Status sortieren](38-raster-nach-status-sortieren.md):** Die Reihenfolge richtet sich jetzt nach dem Status, die Startzeit entscheidet nur innerhalb eines Status.
- [ ] Mehrere Spalten, Zahl passt sich der Fensterbreite an (Mindestbreite etwa 240 px)
