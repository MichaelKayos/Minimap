# 06: Marken in der Git-Naht: Umfang messen und Schnitt planen

**What to build:** Untersuchen, wie die Git-Ports und `src/main/git/` auf `AbsolutePath` umgestellt werden können, und den Umbau in Tickets je Sitzung schneiden.

**Type:** research

**Status:** needs-triage

## Befund

- Die Git-Ports nehmen Pfade als `string`: `src/main/ports/git-cli.ts:34` (`NewWorktree.path`), dazu 55 Parameter `repo: string` oder `folder: string` in derselben Datei; `src/main/ports/git-files.ts:10-91` durchgehend.
- In `src/main/git/` stehen 222 Stellen der Form `environmentPath|folder|root|cwd|path: string` gegen 26 mit `AbsolutePath`; `NewWorktreeResult.path` ist `string` (`src/main/git/new-worktree.ts:55`).
- Die Regel „Pfade und IDs als Marken“ (architecture/101, architecture/103, `docs/architecture.md`, „Was wohin gehört“) gilt für den Datei-Port, endet aber an der Git-Grenze. Ein Eintrag statt eines vollen Pfads fällt dort nicht beim Übersetzen auf.
- Der Umbau ist zu groß für eine Sitzung und berührt die laufenden Tickets integrationsreview/19 bis 27.

## Abnahmekriterien

- [ ] Ein Bericht unter `.scratch/kern-und-ports/research/marken-git/` zählt die betroffenen Signaturen je Port und je Datei und nennt die Ränder, an denen Pfade aus `git`-Ausgaben entstehen (dort Markierung im Adapter oder mit Schema).
  - Prüfung: standard · Zahlen nachvollziehbar, Ränder mit `datei:zeile` · manual
- [ ] Der Bericht schlägt eine Reihenfolge vor, in der jeder Schritt allein grün bleibt (etwa erst `WorktreeFiles`, dann `GitCli`, dann `src/main/git/`).
  - Prüfung: review · Reihenfolge ohne Schritt, der alles auf einmal ändert · manual
- [ ] Je Schritt ein Ticket in diesem Bereich, mit Bezug auf dieses.
  - Prüfung: standard · Tickets angelegt und verlinkt · manual

## Comments
