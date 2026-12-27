---
stage: verify
---

# 158: Läufe, Regeln, Trigger und Arbeitsbereiche kapseln

**What to build:** Die vier Speicher unter workflows über ihre vorhandenen fachlichen Operationen vom Dateizugriff trennen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Pro Bestand prüfen Vertragstests den Geltungsbereich, konkurrierende Aktualisierung und Wiederöffnen.
- [x] Ein fehlgeschlagener Eintrag im Regelprotokoll erlaubt keinen zusätzlichen Zugriff. Geheimnisse bleiben im bestehenden Schutzpfad.
- [x] Ein erneut gelesener Lauf oder Trigger erzeugt nach Abbruch keinen doppelten Auftrag.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Workflow-Tests prüfen die vier getrennten Journale, Revisionen, Wiederanlauf, Rollen und Reservierungen. Die zusätzliche Probe wies für alle vier ein ungültiges Update zurück.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
