# 36: Datei aufs Terminal ziehen

**What to build:** Der Nutzer zieht eine Datei aus dem Baum auf das Terminal im Vollbild. Die App fügt den Pfad in die Eingabe der Session ein. [Spezifikation](../spec.md) Abschnitt 8.4.

**Blocked by:** 23 (Session im Vollbild bedienen), 33 (Explorer-Baum)

**Status:** ready-for-agent

- [ ] Loslassen auf dem Terminal fügt `@relativer/pfad` (relativ zur Umgebung) ein, ohne abzuschicken
- [ ] Ziehen auf eine Kachel im Raster tut nichts
