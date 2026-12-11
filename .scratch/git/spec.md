---
title: "Git"
description: "Was Minimap aus Git liest und mit Git tut: Branch in der Statusleiste, Git-Stand im Dateibaum, Ordner aus Git klonen."
epic: "integrations"
---

# Git

Das Feature sammelt, wo Minimap mit Git zusammenarbeitet. Es gehört zum Epic „Integrations“; was GitHub betrifft (Pull Requests, CI, Issues), steht im Feature [GitHub](../github/spec.md). Bis 2026-12-11 hieß der Ordner `integrationen`; Verweise wie `integrationen/02` meinen das Ticket `git/02`. Jedes Ticket nennt unter **Früher:** seine Nummer von vor der Einteilung in Bereiche.

## Spezifikationen

- [Git-Branch in der Statusleiste](specs/git-branch.md) (früher `git-branch`): Die Statusleiste zeigt den aktuellen Git-Branch des geöffneten Ordners und zieht bei einem Wechsel innerhalb von etwa einer Sekunde nach.

„Ordner aus Git klonen“ (früher `git-clone`) hat keine eigene Spezifikation; die Entscheidungen stehen im Ticket [05](issues/05-ordner-aus-git-klonen.md).

## Code

- Worktrees für Sessions (früher Ticket 06) sind ein eigener Bereich: [worktree-management](../worktree-management/spec.md).
- `src/main/git/branch.ts` liest den Branch (auch detached HEAD und Worktrees), `src/main/git/branch-watch.ts` sieht alle 500 ms nach.

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern. PR, CI und GitHub-Issues (G08, G23) stehen jetzt im Feature [GitHub](../github/spec.md).

- **Linear-Issues** (G23, später): zuerst lesend importieren oder verlinken, mit stabiler ID, Herkunft und einer Regel für Konflikte; Markdown im Repo bleibt der Standard. Gehört, wenn es kommt, in ein eigenes Feature unter dem Epic „Integrations“.
- **Team-Claims** (G22, später): Koordination über Git und PR; keine behauptete Sperre über unabhängige Clones ohne Koordinationsdienst.
