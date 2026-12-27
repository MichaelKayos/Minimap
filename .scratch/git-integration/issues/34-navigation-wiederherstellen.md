---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 34: Auswahl und Suche nach dem App-Neustart wiederherstellen

**What to build:** Erhalte Filter, festgehaltene Basis, Commit und Scrollposition pro Umgebung über einen Neustart hinweg.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Zwei Umgebungen stellen ihre eigene Ansicht wieder her. Gleichnamige Branches und Tags bleiben unterscheidbar.
- [ ] Entfernte Referenzen und nicht mehr erreichbare Commits zeigen einen verständlichen Rückweg ohne Netzwerkzugriff.
- [ ] Eine getrennte Probe misst die Kosten der Dateisuche bei langen Historien und prüft den Abbruch beim Wechsel der Umgebung.

## Comments
