# 23: Raster nach Status sortieren

**Früher:** `session-app/38`

**What to build:** Das Raster ordnet die Sessions nach ihrem **Status**, damit oben steht, was den Nutzer braucht: nach der Kachel „＋ Neue Session“ kommen *braucht dich*, *frei*, *läuft*, *beendet*. Das ersetzt die bisherige Reihenfolge nach Startzeit. [Spezifikation](../specs/session-app.md) Abschnitt 5.2.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Reihenfolge im Raster: „＋ Neue Session“, dann *braucht dich*, *frei*, *läuft*, *beendet*
  > **Überholt durch [Beendete Sessions hinter einem Button verstecken](25-beendete-sessions-hinter-button-verstecken.md):** Beendete Sessions stehen nicht mehr im Raster, sondern hinter dem Button „Beendet (N)“.
- [x] Innerhalb eines Status steht die älteste Session vorn (nach Startzeit)
- [x] Eine Session ohne bekannten Status („–“) steht nach denen, die *läuft* sind, und vor den *beendeten*
- [x] Wechselt eine Session den Status, rückt ihre Kachel ohne Neustart an die neue Stelle
- [x] Eine neu gestartete Session wird wie jede andere nach ihrem Status eingeordnet
- [x] Die Wechsel-Kästchen im Vollbild haben dieselbe Reihenfolge wie das Raster
- [x] Beim Umsortieren bleiben die Live-Terminals erhalten und bauen sich nicht neu auf
- [x] Die Startseite (Reihenfolge der Karten) und die Archiv-Liste bleiben unverändert

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Geprüft beim Bau mit nachgestellten Daten. Die Startseite wurde nicht in der App geprüft; ihr Code blieb in diesem Ticket unverändert.
