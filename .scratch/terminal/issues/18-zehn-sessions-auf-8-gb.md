# 18: Zehn Sessions auf einem Rechner mit 8 GB

**Früher:** `nachlauf/04`

**What to build:** Beim Messen (`terminal/17`) war der Zusagespeicher mit zehn Hintergrund-Sessions erschöpft: 44 `claude.exe` mit zusammen 11 GB, Minimap selbst rund 0,8 GB. `claude attach` und `claude agents` stürzten ab (0xC0000409), `new Worker` scheiterte mit `EINVAL`, `dwm.exe` stürzte ab. Minimap blieb bedienbar.

Zu klären, nicht sicher zu bauen:

1. Wie viel davon hält Minimap selbst fest: Je angehängter Session läuft ein `claude attach` (rund 80 MB) dauerhaft, auch für Kacheln außerhalb des sichtbaren Bereichs. Prüfen, ob Kacheln außer Sicht das `attach` beenden und beim Hinsehen neu anhängen können (Kosten: Aufbau beim Zurückscrollen).
2. Ein Hinweis in der App, wenn der Rechner knapp wird (freier Zusagespeicher unter einer Grenze), statt nur Fehler im Protokoll.
3. Die Hauptschleife mit zehn Sessions auf einem Rechner mit genug Speicher messen (offen aus `terminal/17`).

**Status:** ready-for-human — Luis entscheidet, ob Punkt 1 und 2 gewollt sind, und misst Punkt 3 auf einem Rechner mit mehr Speicher

- [ ] Entscheidung zu 1 und 2 unter „Comments“
- [ ] Messung zu 3 mit Aufzeichnung

## Comments
- Gebündelt (6. Dezember 2026): Die Messung ist Teil von [Zehn Sessions auf einem Rechner mit genug Speicher messen](19-zehn-sessions-mit-genug-speicher-messen.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Entscheidung zu Punkt 1 und 2 fällt in [Speicher bei vielen Sessions: entscheiden](20-speicher-bei-vielen-sessions-entscheiden.md).
