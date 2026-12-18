---
stage: verify
---

# 06: Git-Leiste mit Verlauf des aktuellen Branches

**What to build:** Eine eigene Leiste rechts, die sich über Branch und Zustand in der Statusleiste öffnet: oben die Änderungen im Arbeitsordner, darunter der Verlauf des aktuellen Branches als Graph, mit Details und Diff je Commit. Sie liest nur.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Clickdummy unter `.scratch/git/prototype/git-leiste/` mit echter Historie dieses Repos, README und Hash-Einstiegen.
- [x] Die Leiste ist eine eigene Spalte rechts neben der Arbeitsfläche, unabhängig vom Lesefenster der rechten Seitenleiste; im schmalen Fenster liegt sie über der Arbeitsfläche.
- [x] Branch und Zustand in der Statusleiste sind ein Knopf, der die Leiste öffnet und schließt; dazu ✕ und ⌘⇧G / Strg+Umschalt+G. Offen/zu und Breite bleiben je Ordner erhalten.
- [x] Der Verlauf zeigt die Linie des aktuellen Branches mit allen Merges aufgeklappt; die zusammengeführten Commits stehen als Seitenlinie (höchstens 30 je Merge, dann „+n weitere“).
- [x] Ein kleiner Knopf mit Zeichen oben am Verlauf („Nur Branch-Linie“, `aria-pressed`) schaltet auf die reduzierte Ansicht mit nur den ersten Eltern; die Wahl bleibt erhalten. „+n“ klappt einen Merge in beiden Ansichten einzeln auf und zu.
- [x] Ein Klick auf einen Commit zeigt darunter Nachricht, Autor, Zeit, Hash und Dateien; eine Datei öffnet ihren Diff im Feld. Dasselbe für Dateien unter „Änderungen“.
- [x] Im Diff haben hinzugefügte Zeilen einen grünen Hintergrund und ein grünes ＋, entfernte einen roten Hintergrund und ein rotes − ([git-integration I20](../../git-integration/spec.md)).
- [x] Keine schreibenden Git-Aktionen (kein Commit, Checkout, Reset, Cherry-Pick).
- [x] Die Linie des aktuellen Branches grau; jede Seitenlinie in einem eigenen Stufenton (`stage-violet`, `stage-teal`, `stage-orchid`, `stage-stone`, reihum), die PR-Nummer am Merge in derselben Farbe. Keine Statusfarbe; HEAD als Ring, Merges hohl.

## Comments

- 2026-12-13, Clickdummy-Runde 1: [Clickdummy](../prototype/git-leiste/clickdummy.html), [README](../prototype/git-leiste/README.md). Entscheidungen G1–G3 in [`../spec.md`](../spec.md).
- Berührt die Grenze „keine Git-Oberfläche“ in PRODUCT.md und `docs/adr/0016-git-nur-fuer-worktrees.md` / `0017-git-status-in-der-statusleiste.md`. Vor dem Bau eine ADR oder eine Änderung dieser Sätze.
- 2026-12-13, Runde 2: Aufgeklappt ist der Standard, der Knopf „Nur Branch-Linie“ oben am Verlauf schaltet auf reduziert (G4). Seitenlinien kompakt, Breite des Graphen je Merge-Block.
- 2026-12-13, Runde 3: Seitenlinien je Branch in Stufentönen, PR-Nummer in der Farbe ihrer Linie (G5).
- 2026-12-13 (Orchestrator, git-integration): Gebaut in Welle 1 (Commits c260dcb1f, e03b21d9b, 9fda43db7), Prüfung am Ende des Laufs. Nicht gebaut aus dem Clickdummy: Rechtsklick-Menü, Pfeiltasten im Verlauf, Zeile „Basis main“. Im schmalen Fenster ohne Abdunklung.
- 2026-12-13 (Orchestrator): Review-Fix (`--untracked-files=all` für neue Ordner + Symlink-Prüfung in `untrackedPatch`, Commit `5ee57ba6d`, `249598720`). Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde, E2E `47-git-leiste`: grün). Verschoben nach `verify`.
