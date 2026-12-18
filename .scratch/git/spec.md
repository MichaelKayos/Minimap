---
title: "Git"
description: "Was Minimap aus Git liest und mit Git tut: Branch in der Statusleiste, Git-Stand im Dateibaum, Ordner aus Git klonen."
epic: "integrations"
---

# Git

Das Feature sammelt, wo Minimap mit Git zusammenarbeitet. Es gehört zum Epic „Integrations“; was GitHub betrifft (Pull Requests, CI, Issues), steht im Feature [GitHub](../github/spec.md). Bis 2026-12-11 hieß der Ordner `integrationen`; Verweise wie `integrationen/02` meinen das Ticket `git/02`. Jedes Ticket nennt unter **Früher:** seine Nummer von vor der Einteilung in Bereiche.

## Git-Leiste und Veröffentlichung

Die historischen Aussagen zur rein lesenden Leiste betreffen den ersten Ausbau. Aktuell gelten [Git-Integration](../git-integration/spec.md), [native manuelle Veröffentlichung](../../docs/adr/0025-manuell-committen-und-pushen.md) und [manuelles Entfernen](../../docs/adr/0026-manuell-entfernen.md). Der Hauptordner bleibt die Grenze. Die Freigaben für Chat und Workflow sind davon unabhängig.

## Spezifikationen

- [Git-Branch in der Statusleiste](specs/git-branch.md) (früher `git-branch`): Die Statusleiste zeigt den aktuellen Git-Branch des geöffneten Ordners und zieht bei einem Wechsel innerhalb von etwa einer Sekunde nach.

„Ordner aus Git klonen“ (früher `git-clone`) hat keine eigene Spezifikation; die Entscheidungen stehen im Ticket [05](issues/05-ordner-aus-git-klonen.md).

## Git-Leiste mit Verlauf

Ticket [06](issues/06-git-leiste-mit-verlauf.md), [Clickdummy](prototype/git-leiste/clickdummy.html). Entschieden am 2026-12-13:

- **G1, aktualisiert am 15.12.2026:** Die Git-Ansicht nutzt den gemeinsamen rechten Seitenbereich. Die bisherige eigene Spalte aus PR #56 entfällt. Der rechte Bereich bestimmt Breite und Schublade. Die Wahl der Git-Abschnitte und die Verlaufseinstellung bleiben je Umgebung erhalten.
- **G2:** Sie liest nur: Änderungen im Arbeitsordner, Verlauf, Details eines Commits mit Dateien, Diff einer Datei im Feld. Keine schreibenden Git-Aktionen.
- **G3:** Der Clickdummy zeigt die echte Historie dieses Repos, dazu einen Feature-Branch mit vielen Commits als zweiten Datensatz.
- **G4** (Runde 2): Der Verlauf zeigt standardmäßig alle Merges der Branch-Linie aufgeklappt. Ein kleiner Knopf mit Zeichen oben am Verlauf schaltet auf die reduzierte Ansicht (nur erste Eltern); die Wahl bleibt erhalten.
- **G5** (Runde 3): Branches im Graphen haben eigene Farben aus den Stufentönen (violett, türkis, orchidee, stein, reihum); die Linie des aktuellen Branches bleibt grau. Statusfarben (Gelb, Blau, Grün) kommen im Graphen nicht vor.
- **G6** (2026-12-13, vor dem Bau): ⌘⇧G / Strg+Umschalt+G öffnet und schließt die Git-Leiste, wie die Quellcodeverwaltung in VS Code. „Zurück zum Raster“ gibt die Taste ab und bekommt ⌘⇧R / Strg+Umschalt+R.

## Code

- Worktrees für Sessions (früher Ticket 06) sind ein eigener Bereich: [worktree-management](../worktree-management/spec.md).
- `src/main/git/branch.ts` liest den Branch (auch detached HEAD und Worktrees), `src/main/git/branch-watch.ts` sieht alle 500 ms nach.

## Hinweise aus der Produktrecherche (nicht entschieden)

Aus der Produktrecherche vom 2026-12-10 (lokal unter `docs/research/`, nicht versioniert). Vorschläge, keine Entscheidungen; die Research-IDs stehen in Klammern. PR, CI und GitHub-Issues (G08, G23) stehen jetzt im Feature [GitHub](../github/spec.md).

- **Linear-Issues** (G23, später): zuerst lesend importieren oder verlinken, mit stabiler ID, Herkunft und einer Regel für Konflikte; Markdown im Repo bleibt der Standard. Gehört, wenn es kommt, in ein eigenes Feature unter dem Epic „Integrations“.
- **Team-Claims** (G22, später): Koordination über Git und PR; keine behauptete Sperre über unabhängige Clones ohne Koordinationsdienst.
