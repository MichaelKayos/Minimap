# 31: Umbenennen

**What to build:** Über ✎ auf der Kachel oder in der Kopfzeile gibt der Nutzer einer Session einen neuen Titel. Was ✎ tut, hängt vom Ort ab. [Spezifikation](../spec.md) Abschnitt 9.5.

**Blocked by:** 23 (Session im Vollbild bedienen)

**Status:** ready-for-agent

- [ ] ✎ auf der Kachel, in der Kopfzeile und im Rechtsklick-Menü, überall gleiches Verhalten
- [ ] Ort *App*: tippt `/rename <name>` in die eigene PTY, nur bei Status *frei*; sonst gesperrt mit „Geht, sobald die Session frei ist.“
- [ ] Ort *nirgends*: Agent SDK `renameSession(id, titel, { dir })`
- [ ] Ort *Terminal*: gesperrt mit „Im Terminal `/rename` tippen.“
- [ ] Ort *Hintergrund*: gesperrt bis zum Anhängen
- [ ] Der neue Titel erscheint in der Kachel (`customTitle` aus `listSessions`)
- [ ] Abschnitt 11 ausprobiert nach [research/14-umbenennen.md](../research/14-umbenennen.md) und im Ticket notiert
