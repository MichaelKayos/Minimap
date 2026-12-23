---
stage: verify
---

# 157: Lokale Board-Konfiguration isolieren

**What to build:** Den Profilanteil von workflow/config-store von der geteilten Repository-Konfiguration trennen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Tests prüfen Vorrang der geteilten Datei, lokale Rückfallwerte und Erhalt unbekannter Schlüssel.
- [x] Eine extern geänderte oder neuere Repository-Datei wird nicht überschrieben. Tickets und Vorlagen bleiben eigenständige Dateien.
- [x] Der Profiladapter kann ausgetauscht werden, ohne den Dateiwächter oder den Markdown-Vertrag zu ändern.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Tests zu workflow.repo-config, workflow.epics und config-store prüfen unbekannte Felder und die Weitergabe in die gemeinsame Konfiguration. Der Dateiwächter bleibt beim Projekt.

21.12.2026 · PR #300 erweitert die Abgrenzung auf alle 55 festen und neun dynamischen Bestände. Der zusätzliche Dateizugang ist entfernt. Die Prüfung umfasst die neuen Verträge unter tests/unit/main/adapters/app-data/profile.test.ts. Die erste Linux-Prüfung wies auf veraltete Testverdrahtung sowie eine zu lange Datei hin. Die Korrektur nutzt die fachlichen Ports auch im Testaufbau. 140 gezielte Tests bestanden.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
