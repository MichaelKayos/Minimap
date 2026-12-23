---
stage: verify
---

# 148: Zuletzt genutzte Umgebungen und Einträge kapseln

**What to build:** Die beiden Listen unter environment mit eigenen typisierten Operationen führen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Die bisherige Liste ohne Versionsfeld öffnet sich weiterhin. Entfernen und erneutes Öffnen erhalten Reihenfolge und Grenzen.
- [x] Zwei Umgebungen teilen keine Suchhistorie. Zwei Fenster verlieren bei verschachtelten Änderungen keine Aktualisierung.
- [x] Die Tests prüfen erneutes Öffnen und unlesbare Daten mit beiden Umsetzungen.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Tests unter environment und die ergänzende Probe mit getrennten Zugängen zu Temp-Profil und Speicherersatz belegen Ordnertrennung, erneutes Öffnen, Fehler und Rücknahme.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
