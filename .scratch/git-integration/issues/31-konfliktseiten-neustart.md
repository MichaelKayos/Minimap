---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 31: Konfliktseiten benennen und Wiederaufnahme nach Neustart prüfen

**What to build:** Ordne die Seiten des Konflikteditors den tatsächlichen Referenzen des laufenden Git-Vorgangs zu.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Merge, Rebase und Cherry-pick zeigen richtige Seitenbezeichnungen. Ohne eindeutige Referenz erscheint eine neutrale Bezeichnung.
- [ ] Nach einem Neustart erkennt die Ansicht den Vorgang und zeigt den aktuellen Konfliktstand ohne automatisches Schreiben.
- [ ] Tests prüfen geänderte Indexstufen, fremde Bearbeitungen und getrenntes Speichern, Vormerken und Fortsetzen.

## Comments
