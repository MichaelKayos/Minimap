---
stage: verify
---

# 149: Fensterzustand und Arbeitsbereiche entkoppeln

**What to build:** Fenstergeometrie, Layouts, Bibliothek und Browser-Tabs über getrennte Sichtweisen auf den Profilspeicher laden und sichern.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Schließen, erneut öffnen und ein verzögerter letzter Schreibvorgang sind für zwei Fenster geprüft.
- [x] Unbekannte oder neuere Layouts bleiben geschützt. Die bisherige Zuordnung zu Umgebungen bleibt stabil.
- [x] Browser-Gäste behalten flüchtige Partitionen. Die Migration liest weiterhin kompatible Layouts.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Fenster- und Browser-Suiten prüfen alte Stände, Schreibreihenfolge und getrennte Gastpartitionen. Die Journey anordnung-behalten bestätigte die Wiederherstellung nach Neustart.

21.12.2026 · PR #300 erweitert die Abgrenzung auf alle 55 festen und neun dynamischen Bestände. Der zusätzliche Dateizugang ist entfernt. Die Prüfung umfasst die neuen Verträge unter tests/unit/main/adapters/app-data/profile.test.ts. Die erste Linux-Prüfung wies auf veraltete Testverdrahtung sowie eine zu lange Datei hin. Die Korrektur nutzt die fachlichen Ports auch im Testaufbau. 140 gezielte Tests bestanden.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
