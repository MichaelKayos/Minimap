# 50: Kacheln, Kopfzeile, Raster und Leseansicht als Komponenten prüfen

**What to build:** Kachel, Kopfzeile, Subagent-Liste, Wechsel-Panel, Beendet-Liste und Leseansicht haben Komponententests; die E2E-Fälle prüfen danach nur noch Layout, Wächter und das echte Terminal.

**Type:** task

**Blocked by:** 40, 49

**Status:** needs-triage

## Abnahmekriterien

- [ ] `SessionTile.test.ts`: Model kurz (913), „Wartet auf Verbindung …“ genau einmal (2543), „Verbinden gescheitert“ mit Knopf (3210), ohne Herkunft kein `.location` (6189).
- [ ] `SessionHeader.test.ts`: Herkunft „–“, „30 Subagents“ mit Tooltip-Zeilen (6189, 6338).
- [ ] `SubagentList.test.ts`: Name und Status, Text statt HTML (`<img onerror>` bleibt Text), Klassen für läuft und fertig, keine Liste ohne Subagents (6304).
- [ ] `SessionSwitcher.test.ts`, `EndedList.test.ts`, `ReadingView.test.ts`: Chips, Fokus auf der wartenden Zeile, Enter, Beendet-Liste ohne Archivierte, „Fortsetzen nicht möglich“, Markdown-Struktur der Leseansicht; eine unbenannte Session heißt in Kachel, Kopfzeile und Liste gleich (464, 591, 2424).
- [ ] Filterzustand der Zähler aus `EnvironmentView.vue` in ein Composable oder eine Funktion gezogen und getestet: `aria-pressed`, Enter, Leertaste, Esc, „Alle zeigen“ (2891).
- [ ] E2E: 913, 2424, 2543, 6189 entfernt; 464, 591, 2891, 3210, 6304, 6338 auf Layout, Wächter und echtes Terminal gekürzt (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. 2543 läuft heute nur unter Windows; als Komponententest überall. `EnvironmentView.vue` ist zu groß, um es als Ganzes zu mounten; das Herausziehen des Filters ändert App-Code (abstimmen mit Ticket 16).
