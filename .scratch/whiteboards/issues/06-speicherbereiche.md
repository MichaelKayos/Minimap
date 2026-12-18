# 06: Persönliche und projektbezogene Whiteboards speichern

**What to build:** Die Bibliothek je nach Auswahl aus dem Minimap-Profil oder der aktiven Projektumgebung laden und Inhalte im gewählten Bereich speichern. Die persönlichen Prioritäten liegen im Profil.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 7, 9, 15.

## Abnahmekriterien

- [ ] Mit Testdaten für Board, Gruppenbaum, Zuordnung und Vorlage kann ein zweites Profil die geteilten Daten aus dem Projektindex lesen. Persönliche Priorisierungen sind ausgeschlossen.
- [ ] Persönliche Boards bleiben bei einem Projektwechsel lokal verfügbar. Ihre Inhalte und Metadaten landen nicht in Projektdateien.
- [ ] Projektboards liegen in der jeweiligen Umgebung unter `.minimap/whiteboards/`. Bestehende Canvas-Dateien der Umgebung bleiben an ihrem Ort.
- [ ] Gleichnamige Boards bleiben unabhängig. Suche, Gruppen, Archiv und Priorisierung berücksichtigen den ausgewählten Bereich.
- [ ] Ein Bereichswechsel schützt offene Änderungen. Fehlende Schreibrechte führen zu einer verständlichen Meldung ohne Wechsel des Speicherziels.
- [ ] Für beide Speicherorte sind Lesen, Schreiben, erneutes Öffnen und der Wechsel zwischen zwei Projekten geprüft.
- [ ] Speicherzugriffe beider Bereiche mit Testprofilen und temporären Ordnern prüfen. Version und Bereich gehören zur Schreibprüfung. Ein fremdes Ziel außerhalb des erlaubten Wurzelordners wird abgewiesen.

## Comments

[Clickdummy](../prototype/bibliothek/clickdummy.html#personal) · Projektvorlagen werden geteilt. Reihenfolge und Anheftungen bleiben lokal.

15.12.2026 · Übergabe an den Autopilot. Getrennte Speicher und Metadaten mit zwei Profilen.
