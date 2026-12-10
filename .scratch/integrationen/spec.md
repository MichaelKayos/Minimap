---
title: "Integrationen"
description: "Was Minimap von Werkzeugen außerhalb liest oder an sie gibt, bisher Git: Branch in der Statusleiste, Git-Stand im Dateibaum, Ordner aus Git klonen."
---

# Integrationen

Der Bereich sammelt, wo Minimap mit Werkzeugen außerhalb der App zusammenarbeitet. Bisher ist das Git. Jedes Ticket nennt unter **Früher:** seine Nummer von vor der Einteilung in Bereiche.

## Spezifikationen

- [Git-Branch in der Statusleiste](specs/git-branch.md) (früher `git-branch`): Die Statusleiste zeigt den aktuellen Git-Branch des geöffneten Ordners und zieht bei einem Wechsel innerhalb von etwa einer Sekunde nach.

„Ordner aus Git klonen“ (früher `git-clone`) hat keine eigene Spezifikation; die Entscheidungen stehen im Ticket [05](issues/05-ordner-aus-git-klonen.md).

## Code

- Worktrees für Sessions (früher Ticket 06) sind ein eigener Bereich: [worktree-management](../worktree-management/spec.md).
- `src/main/git/branch.ts` liest den Branch (auch detached HEAD und Worktrees), `src/main/git/branch-watch.ts` sieht alle 500 ms nach.
