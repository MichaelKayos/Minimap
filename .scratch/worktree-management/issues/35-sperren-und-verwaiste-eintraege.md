---
references: [".scratch/git-integration/research/git-control-center/paritaet.md",".scratch/worktree-management/issues/18-aufraeumen-sperre-sichtbar.md"]
---

# 35: Worktree-Sperren und verwaiste Einträge vorab prüfen

**What to build:** Ergänze die bestehende Aufräumprüfung um eine gemeinsame Vorschau für gesperrte und fehlende Arbeitsordner.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Die Liste unterscheidet fremde und eigene Sperren, fehlende Ordner sowie aktive Sessions und Terminals.
- [ ] Eine Vorschau benennt betroffene Git-Einträge und erhaltene Dateien. Fremde Sperren werden nie still gelöst.
- [ ] Ein zwischen Vorschau und Bestätigung zurückgekehrter Ordner verhindert das Entfernen. Tests verwenden isolierte Worktrees.

## Comments
