# 25: Neue Session per Schnellstart

**What to build:** Ein Klick auf „＋ Neue Session“ oder Cmd+N startet sofort eine neue Session und zeigt sie im Vollbild. [Spezifikation](../spec.md) Abschnitt 7.1, 7.2 und 7.4.

**Blocked by:** 23 (Session im Vollbild bedienen)

**Status:** ready-for-agent

- [ ] Die App startet `claude --bg` in der Login-Shell im Ordner der Umgebung, liest die ausgegebene Session-ID und hängt sich mit `claude attach <id>` an
- [ ] Die neue Session öffnet sich sofort im Vollbild; ihre Kachel steht hinten im Raster („＋ Neue Session“ ist die erste Kachel)
- [ ] Gemerkte Werte werden genutzt, sobald es sie gibt (Ticket 26); bis dahin ohne Schalter
- [ ] Läuft der Hintergrund-Dienst nicht oder fehlt `claude`: Vollbild mit Fehlermeldung im Terminal und Knopf „Erneut versuchen“, keine Kachel
