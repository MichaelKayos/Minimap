---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 30: Weitere Reset-Modi und Wiederherstellung prüfen

**What to build:** Vergleiche die Git-Modi keep, merge und hard mit den bestehenden Soft- und Mixed-Aktionen.

**Type:** research

**Status:** needs-triage

**Priorität:** P2

## Abnahmekriterien

- [ ] Eine Matrix zeigt Auswirkungen auf HEAD, Index, Arbeitskopie, unversionierte Dateien und laufende Sessions.
- [ ] Ein isoliertes Beispiel je Modus dokumentiert, was das Reflog wiederherstellt und welche Inhalte verloren gehen können.
- [ ] Für jeden Modus gibt es eine begründete Produktentscheidung mit Vorschau, Sicherung und Abbruchkriterien.

## Comments
