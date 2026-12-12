# 19: Zehn Sessions auf einem Rechner mit genug Speicher messen

**What to build:** Eine Aufzeichnung der gepackten App mit zehn Sessions auf einem Windows-Rechner mit mindestens 16 GB liefert alle Messwerte, die fünf Tickets noch fehlen.

**Type:** task

**Status:** ready-for-human — braucht einen Windows-Rechner mit mindestens 16 GB

## Warum ein Sammel-Ticket

Die Messung in `terminal/17` lief auf einem Rechner mit 8 GB; zehn Hintergrund-Sessions erschöpften dort den Speicher, und die Werte zur Hauptschleife taugen nicht. Dieselbe Aufzeichnung auf einem größeren Rechner belegt die offenen Kriterien aus fünf Tickets auf einmal. Jedes Kriterium unten ist das offene Kriterium seines Tickets, wo nötig auf dieses System eingegrenzt oder um den Weg ergänzt; dort wird es abgehakt und der Wert eingetragen.

## Wie

Wie in [terminal/17](17-den-ausgelieferten-stand-messen.md) mit den [Messskripten](../../technik/assets/feinschliff/24-messung/): Paket per Doppelklick im Explorer starten, Diagnose-Aufzeichnung (Menü), Umgebung mit zehn Sessions öffnen, danach zehn Minuten mit zehn Sessions laufen lassen. Vor der Messung den freien Zusagespeicher notieren.

## Abnahmekriterien

- [ ] [terminal/09](09-gestaffelt-anhaengen.md): Aufzeichnung beim Öffnen einer Umgebung mit zehn Sessions unter Windows: 99 % der Schleifen des Hauptprozesses unter 50 ms. Vorher und nachher unter „Comments“
- [ ] [terminal/17](17-den-ausgelieferten-stand-messen.md): Alle zehn Größen gemessen, Tabelle mit Mittel und schlechtestem Wert unter „Comments“, Aufzeichnungen liegen unter [Feinschliff](../../technik/assets/feinschliff/)
- [ ] [terminal/18](18-zehn-sessions-auf-8-gb.md): Messung zu 3 mit Aufzeichnung
- [ ] [terminal/12](12-abnahme-auf-beiden-systemen.md): Die Zielwerte aus [Windows-Terminal](../specs/windows-terminal.md), Abschnitt 6, sind mit einer Aufzeichnung belegt
- [ ] [terminal/10](10-ein-pty-prozess-mit-buendeln-und-bremse.md): `terminal:conpty-start` ist beim ersten Terminal nicht langsamer als bei den folgenden: Der Helfer steht schon
- [ ] Die Aufzeichnungen liegen unter [24-messung](../../technik/assets/feinschliff/24-messung/) oder einem neuen Ordner daneben, mit dem freien Speicher vor der Messung

## Comments

- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): Die Aufzeichnungen im verlinkten Ordner stammen aus dem Lauf auf dem 8-GB-Rechner in terminal/17. Der zehnminütige Speicherlauf enthält fünf Sessions. Der Messlauf mit zehn Sessions auf dem größeren Windows-Rechner steht aus.
