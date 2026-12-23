---
stage: verify
---

# 145: Bestehende JSON-Garantien mit Tests sichern

**What to build:** Den Ist-Vertrag von AppData vor dem ersten Umbau mit isolierten Profilen festhalten.

**Type:** task

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Fehlend, defekt, falsche Form, neueres Format und E/A-Fehler sind für read, inspect und readChecked getrennt geprüft.
- [x] Tests belegen Sicherung, preserve, Erhalt unbekannter Schlüssel, versionslose Dateien, verweigerte neuere Fassungen und fehlgeschlagenen Dateiersatz.
- [x] Zwei unmittelbar folgende Änderungen verschiedener Schlüssel bleiben erhalten. Die dokumentierte Garantie benennt ihre Prozessgrenze.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die AppData-Tests einschließlich protection und json-file-busy prüfen die drei Lesewege, Sicherung und Fehler beim Ersetzen. Die Serialisierung gilt im selben Prozess.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
