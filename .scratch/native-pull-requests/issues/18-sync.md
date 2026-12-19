# 18: GitHub-Änderungen kontrolliert abgleichen

**What to build:** Titel, Beschreibung, Status, Kommentare und Reviews mit Vorschau abgleichen und GitHub Actions lesen.

**Type:** task

**Blocked by:** 08, 11, 17

**Status:** needs-triage

## Abnahmekriterien

- [ ] Zwei Änderungen seit dem letzten Abgleich fordern eine Auswahl. Wiederholung verdoppelt keine Kommentare.
- [ ] Lokale Checks, interne Prüfnotizen und Sessions fehlen in jeder ausgehenden Nutzlast. Eine Veröffentlichung braucht Bestätigung.
- [ ] Tests mit simuliertem GitHub decken Offlinebetrieb, Verbindungswechsel und widersprüchliche Zustände ab. Ein externer Status startet keinen lokalen Merge.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).
