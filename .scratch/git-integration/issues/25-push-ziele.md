---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 25: Getrennte Abruf- und Push-Adressen sowie mehrere Ziele verwalten

**What to build:** Erweitere die Remote-Verwaltung um die in Git konfigurierten Lese- und Schreibziele.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Die Ansicht unterscheidet Abrufadresse und jede Push-Adresse. Zugangsdaten bleiben verborgen.
- [ ] Die Freigabe benennt jede tatsächlich betroffene Gegenstelle. Eine geänderte Konfiguration stoppt den Auftrag.
- [ ] Ein simuliertes Scheitern am zweiten Ziel zeigt das erste Ergebnis und erlaubt die gezielte Wiederholung ohne erneuten ersten Push.

## Comments
