# 11: Duplikate in Vue-Komponenten auflösen

**What to build:** Die 21 Klon-Gruppen in Vue-Dateien sind aufgelöst, etwa die gleichen Dialog- und Listenstile als gemeinsame Stile.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `npm run quality -- dupes` meldet in `.vue`-Dateien keine Klon-Gruppe mehr.
- [ ] Gemeinsame Stile liegen an einer Stelle, die zum vorhandenen Stil-Aufbau passt (siehe `DESIGN.md`); gemeinsames Markup und gemeinsame Logik in einer Komponente bzw. einem Composable.
- [ ] Das Aussehen ändert sich nicht: die betroffenen Dialoge und Listen (u. a. `LinkQuestionDialog`, `RenameDialog`, `StopQuestionDialog`, `TakeOverHint`, `ArchiveList`, `EndedList`, `SetupDialog`, `NewFeatureDialog`) vorher/nachher im Screenshot verglichen.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste: `../research/fallow/bericht-2026-12-07-nach-pr20.md`, Abschnitt „Duplicates“ (nach PR20: `EditFeatureDialog`/`NewTicketDialog` schon aufgelöst, zwei Gruppen in `SetupDialog.vue` neu). Entscheidung 5 in Ticket 05.
