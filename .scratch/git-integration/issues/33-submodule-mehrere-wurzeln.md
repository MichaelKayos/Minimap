---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 33: Submodule und mehrere Repository-Wurzeln einordnen

**What to build:** Erprobe die Auswahl des zuständigen Repositorys bei verschachtelten Projekten und Submodulen.

**Type:** prototype

**Status:** needs-triage

**Priorität:** P2

## Abnahmekriterien

- [ ] Eine Testumgebung enthält zwei unabhängige Wurzeln, ein Submodul und einen verknüpften Worktree.
- [ ] Die Zuordnung von Datei, Branch, HEAD und zuständiger Schreibreservierung ist für jeden Fall dokumentiert.
- [ ] Eine Bedienprobe zeigt den Wechsel ohne stillen Fetch, Checkout oder Aktion im falschen Repository.

## Comments
