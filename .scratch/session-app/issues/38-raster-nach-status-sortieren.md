# 38: Raster nach Status sortieren

**What to build:** Das Raster ordnet die Sessions nach ihrem **Status**, damit oben steht, was den Nutzer braucht: nach der Kachel „＋ Neue Session“ kommen *braucht dich*, *frei*, *läuft*, *beendet*. Das ersetzt die bisherige Reihenfolge nach Startzeit. [Spezifikation](../spec.md) Abschnitt 5.2.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Reihenfolge im Raster: „＋ Neue Session“, dann *braucht dich*, *frei*, *läuft*, *beendet*
- [ ] Innerhalb eines Status steht die älteste Session vorn (nach Startzeit)
- [ ] Eine Session ohne bekannten Status („–“) steht nach denen, die *läuft* sind, und vor den *beendeten*
- [ ] Wechselt eine Session den Status, rückt ihre Kachel ohne Neustart an die neue Stelle
- [ ] Eine neu gestartete Session wird wie jede andere nach ihrem Status eingeordnet
- [ ] Die Wechsel-Kästchen im Vollbild haben dieselbe Reihenfolge wie das Raster
- [ ] Beim Umsortieren bleiben die Live-Terminals erhalten und bauen sich nicht neu auf
- [ ] Die Startseite (Reihenfolge der Karten) und die Archiv-Liste bleiben unverändert
