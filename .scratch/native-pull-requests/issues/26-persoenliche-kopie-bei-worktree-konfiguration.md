---
stage: verify
---

# 26: Ein Start scheitert als „abgebrochen“, wenn das Repo eine Konfiguration je Worktree nutzt

**What to build:** Die persönliche Arbeitskopie entsteht auch mit `extensions.worktreeConfig`. Was Minimap wirklich ablehnt, nennt seinen Grund.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

`extensions.worktreeConfig` sperrte die persönliche Arbeitskopie ([20](20-persoenlicher-stand.md)), und „Claude Code · Terminal“ endete als „abgebrochen“ ohne Grund (gefunden in [cli-aufrufe/64](../../cli-aufrufe/issues/64-echte-clis-und-macos-von-hand-pruefen.md)). Die Einstellung selbst startet nichts. Die Sperre deckte eine Lücke der Prüfung ab: `git config --local` nennt die Einträge je Worktree nicht.

## Abnahmekriterien

- [x] Mit `extensions.worktreeConfig` entsteht die Arbeitskopie, mit und ohne `config.worktree`.
  - Beleg: test · personal.test.ts mit echtem Git · d54859f8d
- [x] Filter und Merge-Treiber lehnt Minimap weiter ab, auch in der Konfiguration eines Worktrees.
  - Beleg: test · personal.test.ts mit echtem Git · d54859f8d
- [x] Eine Ablehnung steht mit eigenem Grund am Start und in der Seitenleiste; „abgebrochen“ heißt nur ein Abbruch.
  - Beleg: test · personal-target.test.ts · d54859f8d

## Comments

- 2026-12-25 · Umgesetzt. Einstellungen des Nutzers und des Rechners prüft Minimap wie bisher nicht.
- 2026-12-25 · Von Hand geprüft (Windows 11, Claude Code 2.1.355, Stand aa705176c): Repo mit `extensions.worktreeConfig`, „Claude Code · Terminal“ aus dem Dialog. Die Arbeitskopie entsteht, und Claude startet darin bis zu seiner Frage „Trust this repository?“. Dort abgebrochen, denn das Vertrauen gibt nur der Nutzer; eine laufende Session ist damit nicht belegt.
