---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 32: Repository initialisieren und vorhandenen Klonablauf anbinden

**What to build:** Biete bei fehlendem Repository einen Einstieg zur Initialisierung und zum vorhandenen Klonablauf aus git/05.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Die Vorschau nennt Zielordner und vorhandene Inhalte. Ein bereits übergeordnetes Repository wird kenntlich gemacht.
- [ ] Ein lokaler Test prüft leere und belegte Ordner, Abbruch sowie den ersten Commit ohne bestehendes HEAD.
- [ ] Nach Erfolg verwenden Leiste und Kontrollzentrum denselben erkannten Stand. Kein zweiter Klon-Client wird eingeführt.

## Comments
