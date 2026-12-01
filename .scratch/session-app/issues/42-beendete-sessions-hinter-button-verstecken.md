# 42: Beendete Sessions hinter einem Button verstecken

**What to build:** Beendete Sessions (Status *beendet*, Ort *nirgends*) machen Raster und Kopfzeile unübersichtlich. Sie verschwinden aus dem Raster und aus der Übersicht oben im Vollbild (den Wechsel-Kästchen) und liegen stattdessen hinter einem Button „Beendet (N)“ im Raster, neben „Archiv“. Der Button öffnet eine eigene Ansicht wie das Archiv, mit „◀ Raster“. Dort steht jede beendete Session als Eintrag mit Fortsetzen-Knopf. Setzt man sie fort, läuft sie wieder und erscheint im Raster; ein Klick auf den Titel öffnet die Leseansicht.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Beendete Sessions fehlen im Raster und unter den Wechsel-Kästchen in der Kopfzeile des Vollbilds, ebenso im Popup aus Ticket 41
- [ ] Ein Button „Beendet (N)“ neben „Archiv“ zeigt die Zahl der beendeten Sessions; ohne beendete ist er ausgegraut oder zeigt 0
- [ ] Der Button öffnet eine eigene Ansicht statt des Rasters, mit „◀ Raster“ zurück, in der Gestalt des Archivs; Archivierte stehen dort nicht
- [ ] Jeder Eintrag zeigt Titel und hat einen Fortsetzen-Knopf; ein Klick auf den Titel öffnet die Leseansicht der Session
- [ ] Nach dem Fortsetzen ist die Session nicht mehr beendet, erscheint im Raster und verschwindet aus der Liste; scheitert es, bleibt sie in der Liste und die Meldung ist sichtbar
- [ ] Der Zähler „N beendet“ in der Statusleiste oben entfällt
- [ ] Eine Session, die im Raster oder im Vollbild gerade beendet wird, wandert ohne Neuladen in die Liste; die Session im Vollbild bleibt dabei offen
- [ ] Die Rechtsklick-Menüs und Ticket 38 (Sortierung nach Status) gelten unverändert für die übrigen Sessions
- [ ] E2E-Test: Beendete Session fehlt im Raster und in den Wechsel-Kästchen; Button zeigt die Zahl; Fortsetzen bringt sie ins Raster zurück
- [ ] Bestehende E2E-Tests, die mit der beendeten Session im Raster arbeiten, sind angepasst
