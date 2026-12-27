---
stage: verify
---

# 154: Importquellen vom Migrationsplan entkoppeln

**What to build:** Die Dateiauswahl und Dekodierung vor migrationPlan verlagern und dem Plan geprüfte Quelldaten liefern.

**Type:** task

**Blocked by:** 149, 150, 152, 153, 157

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Der Plan kennt weder APP_FILES noch Buffer, Worker, Dateipfade oder nachgebaute AppData-Objekte. Eine gemeinsame Leselogik deckt Altbestände ab.
- [x] Originalbytes bleiben für Sicherung und Änderungsvergleich verfügbar. Der Test verändert eine Quelle zwischen Prüfung und Veröffentlichung und erwartet Abbruch.
- [x] SQLite-Probe und Speicherersatz prüfen Abbruch, Wiederholung, isolierte Rücksicherung und atomare Marke. Keine produktive Umschaltung.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die SQLite-Probe testet konkurrierende Läufe und eine zwischenzeitliche Änderung. Zusätzlich wurden die sechs Abbruchpunkte mit isoliertem In-Memory-Ziel wiederholt. Die Reihenfolge für die Prüfsumme älterer Sicherungen bleibt erhalten.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
