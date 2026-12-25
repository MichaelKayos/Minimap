---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 37: Veröffentlichungsplan bei Änderungen nach der Vorschau erneut prüfen

**What to build:** Prüfe die vorhandenen Schutzmechanismen für Commits, Teil-Push und Tag-Veröffentlichung unabhängig anhand konkurrierender Änderungen.

**Type:** review

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Die Testmatrix verändert HEAD, Index, Remote-Ziel und veröffentlichte Spitze einzeln zwischen Vorschau, Bestätigung und Start.
- [ ] Jede Abweichung führt zu einer neuen Freigabe oder einer erklärten Ablehnung. Kein Fall löst einen stillen Force-Push aus.
- [ ] Der Bericht verlinkt ausführbare Tests und dokumentiert verbleibende Zeitfenster und sichere Wiederherstellungswege.

## Comments
