---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 27: Einen Stash auf einem neuen Branch wiederherstellen

**What to build:** Biete die Wiederherstellung am ursprünglichen Basiscommit über die bestehende Stash-Identitätsprüfung an.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Die Vorschau nennt Basis, Stash-ID, neuen Branch und Auswirkungen auf Index und Arbeitsordner.
- [ ] Veränderte Stash-Reihenfolge, belegter Branch und laufende Schreiber werden vor dem Start erneut geprüft.
- [ ] Bei Konflikt oder Abbruch bleibt der Stash erreichbar. Eine Entfernung nach Erfolg erfordert eine ausdrückliche Entscheidung.

## Comments
