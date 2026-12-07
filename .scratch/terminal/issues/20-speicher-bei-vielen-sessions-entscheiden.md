# 20: Speicher bei vielen Sessions: entscheiden

**What to build:** Mit den Werten aus 19 entscheidet der Nutzer, ob Kacheln außer Sicht ihr `claude attach` beenden und ob die App warnt, wenn der Rechner knapp wird.

**Type:** grilling

**Blocked by:** 19

**Status:** ready-for-human — Luis entscheidet

## Fragen

Aus `terminal/18`, Punkte 1 und 2, dazu ein Befund aus `terminal/17`:

1. Je angehängter Session läuft ein `claude attach` (rund 80 MB), auch für Kacheln außerhalb des sichtbaren Bereichs. Sollen Kacheln außer Sicht das `attach` beenden und beim Hinsehen neu anhängen? Preis: Aufbau beim Zurückscrollen.
2. Soll die App einen Hinweis zeigen, wenn der freie Zusagespeicher unter eine Grenze fällt, statt nur Fehler ins Protokoll zu schreiben?
3. Scheitert `new Worker` bei vollem Speicher, steht im Protokoll nur `EINVAL`. Soll die Statusabfrage dafür einen lesbaren Text haben?

## Abnahmekriterien

- [ ] [terminal/18](18-zehn-sessions-auf-8-gb.md): Entscheidung zu 1 und 2 unter „Comments“
- [ ] Für jede Frage mit „ja“ gibt es ein Ticket im passenden Bereich; die Entscheidung zu 3 steht unter „Comments“ dieses Tickets

## Comments
