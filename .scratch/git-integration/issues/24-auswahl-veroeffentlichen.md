---
references: [".scratch/git-integration/research/git-control-center/paritaet.md","docs/adr/0045-kontrollzentrum-git.md"]
---

# 24: Nicht zusammenhängende Commits zur Veröffentlichung auswählen

**What to build:** Erprobe eine Veröffentlichung ausgewählter Commits auf einem getrennten Zielbranch ohne Umschreiben des Arbeitsbranches.

**Type:** prototype

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Ein Beispiel mit drei Commits zeigt, wie nur der erste und dritte übernommen werden und wann Abhängigkeiten das verhindern.
- [ ] Die Vorschau benennt neue IDs, Ziel, ausgelassene Änderungen, Konflikte und Abbruchweg.
- [ ] Die Empfehlung beschreibt die erneute Prüfung vor dem Push und Tests gegen ein lokales Bare-Repository ohne Force-Push.

## Comments
