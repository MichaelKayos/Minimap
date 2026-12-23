---
stage: verify
---

# 159: Autopilot-Konfiguration und Laufstand kapseln

**What to build:** folderEntries als internes JSON-Detail hinter den beiden Autopilot-Verträgen führen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Tests prüfen zwei Ordner, deren plattformspezifische Schlüssel und konkurrierende Änderungen.
- [x] Ein Lesefehler setzt keine aktive Konfiguration zurück. Ein abgebrochener Lauf startet durch Wiederöffnen keinen zweiten Auftrag.
- [x] Ein fehlgeschlagenes Speichern wird an den Aufrufer gemeldet und hinterlässt einen erneut lesbaren letzten Stand.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Autopilot-Tests und eine lokale Probe mit zwei Ordnern belegen getrennte Stände und Ablehnung bei Schreibfehlern. Ein fehlgeschlagenes Speichern aktiviert keine neue Konfiguration.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
