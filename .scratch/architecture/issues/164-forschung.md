---
stage: verify
---

# 164: Forschungsdaten und Persona-Entwürfe isolieren

**What to build:** Die vier Profilbestände für Evidenz, Entwürfe, Interviews und Forschungspool aus Studio und IPC herauslösen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Tests laden vorhandene Bestände und prüfen getrennte Umgebungen sowie den Erhalt der Verweise zwischen Einträgen.
- [x] Ein abgebrochener Speichervorgang bei Archivierung oder Bearbeitung löscht keinen noch benötigten Entwurf.
- [x] Beschädigte oder neuere Daten werden gemäß dem dokumentierten Vertrag behandelt. Aufnahmen werden nicht dupliziert.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Routen für Interviews, Personas und Forschung prüfen Altbestand, Schreibfehler, getrennte Profile und Konflikte. Der lokale Stand wird vor dem Ersetzen verglichen.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
