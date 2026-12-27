---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 29: Mehrere Commit-Nachrichten ändern und Rebase-Ergebnis vergleichen

**What to build:** Erweitere den lokalen Rebase-Plan um mehrere Reword-Schritte und einen Vergleich der alten und neuen Serie.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Zwei neue Nachrichten bleiben auch nach Umsortieren dem richtigen Commit zugeordnet. Wechselwirkungen mit Squash sind vorab sichtbar.
- [ ] Nach Erfolg zeigt der Serienvergleich ausgelassene, zusammengefasste und inhaltlich veränderte Commits.
- [ ] Tests mit echtem Git prüfen Konflikt, Fortsetzen und Abbrechen. Eine veränderte Branchspitze verhindert den Start.

## Comments
