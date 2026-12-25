# 21: Stile der Release-Ansichten aufräumen

**What to build:** Doppelte Stilblöcke und ungenutzte Klassen in den Komponenten der Release-Ansichten zusammenlegen oder entfernen, ohne das Aussehen zu ändern.

**Type:** task

**Status:** needs-triage

`quality:change` nennt auf dem Stand von PR 284 35 nicht blockierende Hinweise unter `src/renderer/src/components/workflow/releases/`: wiederholte Deklarationsblöcke (unter anderem `ReleaseLane.vue`, `ProgressBar.vue`, `InvalidReleases.vue`), tiefe Selektoren (`ClosedReleases.vue`, `plan-item.css`) und ungenutzte Klassen in `scoped`-Stilen. Vorgehen wie im Skill `design-system-audit`: allgemeine Regeln nach `src/renderer/src/styles/`, geprüft über berechnete Stile.

## Abnahmekriterien

- [ ] Die Hinweise von fallow zu diesem Ordner sind behoben oder einzeln begründet.
  - Prüfung: standard · Ausgabe von `npm run quality:change` vorher und nachher · manual
- [ ] Das Aussehen ist gleich: berechnete Stile der Planungsfläche, der Liste „Abgeschlossen“ und der Seite eines Releases stimmen vorher und nachher überein.
  - Prüfung: review · Vergleich nach `design-system-audit`, Bilder bei 1280 und 1030 px · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
