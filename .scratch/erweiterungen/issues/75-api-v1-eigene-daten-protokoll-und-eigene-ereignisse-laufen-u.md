# 75: API v1: eigene Daten, Protokoll und eigene Ereignisse laufen über Dienste des Hosts

**What to build:** Die vier Einträge `extensionApi.loadData`, `extensionApi.saveData`, `extensionApi.log` und `extensionEvents.publish` werden keine Operationen des Katalogs (E128): Eigene Daten liegen hinter dem Dienst `profile`, das Protokoll hinter `log`, und eigene Ereignisse sendet die Erweiterung über den Host.

**Type:** task

**Blocked by:** 57, 68, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 128, 137, 162, 163, 212, 190

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Einordnung der vier Einträge: [Tabelle](../../architecture/research/einordnung/c-erweiterungen.md), Frage E3. Die zehn übrigen `extensionApi.*`-Einträge rufen Operationen anderer Bereiche; das baut erweiterungen/62. Jede Methode der API v1 hat damit genau einen Weg (E212).

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `data.loadData` und `data.saveData` lesen und ersetzen ein Dokument der Erweiterung über `profile`; die Datei bleibt, wo sie liegt, und die Grenze von 1 MB gilt weiter.
  - Prüfung: critical · Test mit Daten einer Erweiterung unter `fixtures/`: Inhalt vor und nach der Umstellung gleich · manual
- [ ] `logger` schreibt über `log` mit der Kennung der Erweiterung.
  - Prüfung: standard · Test mit dem Fake des Ports · manual
- [ ] Ein eigenes Ereignis `ext.<id>.*` sendet nur die Erweiterung selbst; der Host prüft Kennung und Manifest wie heute. Einen eigenen Dienst dafür gibt es nicht: `publish` hängt am Feld `events` des Manifests (E190).
  - Prüfung: critical · Test: Eine fremde Kennung wird abgewiesen · manual
- [ ] Keiner der vier Einträge steht im Katalog.
  - Prüfung: standard · Test: `catalog.list` nennt keinen von ihnen · manual
- [ ] Für bestehende Erweiterungen ändert sich an API v1 nichts.
  - Prüfung: standard · Bestehende Tests der API laufen; Regeltest der generierten Typen · manual

## Comments
