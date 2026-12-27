---
stage: verify
---

# 146: Zugriffsgrenze und Ausgangsliste einführen

**What to build:** Eine sinkende Liste der heutigen direkten Profilzugriffe als Architekturtest einführen.

**Type:** task

**Blocked by:** 145

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Die Liste nennt Aufrufort und Zugriff einschließlich AppFile, APP_FILES, dynamischer Namen und Weitergabe von AppData über IPC und AppParts.
- [x] Ein negativer Test erkennt einen neuen Zugriff auch unter Importalias und einen direkten Renderer-Speicherzugriff. Bestehende Spezialadapter bleiben erlaubt.
- [x] Das Inventar lässt sich mit der Liste abgleichen. Entfernte Einträge dürfen nicht unbemerkt zurückkehren.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die anfängliche Liste der direkten Zugriffe ist bis auf die expliziten Infrastrukturgrenzen abgebaut. tests/lint/profilzugriffe.test.ts prüft die verbleibende Grenze und das Inventar enthält alle 38 festen und sechs dynamischen Bestände.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
