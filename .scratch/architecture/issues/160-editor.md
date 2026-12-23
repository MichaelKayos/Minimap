---
stage: verify
---

# 160: Entwürfe, Review und Markdown-Historie isolieren

**What to build:** Lokale Editorzustände und den mehrteiligen Versionsspeicher hinter fachlichen Operationen bündeln.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Entwürfe und Review-Abschlüsse bleiben je Dokument getrennt. Unverfügbarkeit wird von einem fehlenden Entwurf unterschieden.
- [x] Tests simulieren Abbruch zwischen Version und Index sowie Fehler beim Aufräumen. Nur vom Index freigegebene Versionen dürfen verschwinden.
- [x] Der Austausch des Profiladapters ändert weder Originaldateien noch deren Konfliktprüfung.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Markdown-Historie, Entwürfe und Review-Status sind über den Editor-Port geprüft. Ein zusätzlicher Versuch beendete das Schreiben vor dem Bestätigen des Index. Beim erneuten Öffnen war kein unbestätigter Eintrag sichtbar.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
