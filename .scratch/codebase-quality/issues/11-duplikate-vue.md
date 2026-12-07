# 11: Duplikate in Vue-Komponenten auflösen

**What to build:** Die 21 Klon-Gruppen in Vue-Dateien (12 CSS, 7 Template, 2 Script) sind aufgelöst, etwa die gleichen Dialog- und Listenstile als gemeinsame Stile.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `npm run quality -- dupes` meldet in `.vue`-Dateien keine Klon-Gruppe mehr.
- [ ] Gemeinsame Stile liegen an einer Stelle, die zum vorhandenen Stil-Aufbau passt (siehe `DESIGN.md`); gemeinsames Markup und gemeinsame Logik in einer Komponente bzw. einem Composable.
- [ ] Das Aussehen ändert sich nicht: die betroffenen Dialoge und Listen (u. a. `LinkQuestionDialog`, `RenameDialog`, `StopQuestionDialog`, `TakeOverHint`, `ArchiveList`, `EndedList`) vorher/nachher im Screenshot verglichen.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste: `../research/fallow/bericht-2026-12-07.md`, Abschnitt „Duplicates“. Entscheidung 5 in Ticket 05.
