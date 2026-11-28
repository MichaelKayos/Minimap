# 24: Live-Terminal in jeder Kachel

**What to build:** Jede laufende Session im Hintergrund ist in ihrer Kachel live zu sehen, ohne dass der Nutzer klickt. [Spezifikation](../spec.md) Abschnitt 5.3 (Live-Terminal in jeder Kachel).

**Blocked by:** 23 (Session im Vollbild bedienen)

**Status:** ready-for-agent

- [ ] Beim Öffnen einer Umgebung hängt sich die App an jede laufende Session mit Ort *Hintergrund* an, auch wenn sie schon woanders angehängt ist; keine Obergrenze
- [ ] Wechselt eine Session später auf *Hintergrund*, hängt sich die App ebenfalls an
- [ ] Das Terminal läuft immer in voller Größe; die Kachel zeigt nur die unteren Zeilen in kleiner, lesbarer Schrift, rechts abgeschnitten
- [ ] In der Kachel kann man nur zusehen, nicht tippen; Klick öffnet das Vollbild
- [ ] Beim Wechsel ins Vollbild und zurück baut sich nichts neu auf
