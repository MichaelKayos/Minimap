# 02: Herkunft auch in Kopfzeile, Session-Auswahl und Umschalter

**What to build:** Überall, wo die Oberfläche heute den Ort einer Session nennt, also in der Kopfzeile der Session, in der Session-Auswahl und im Session-Umschalter, steht dieselbe Herkunft wie in der Kachel im Raster: App, VS Code oder CLI, bei Hintergrund-Sessions mit dem Zusatz „Hintergrund“. Danach nennt die Oberfläche den Ort nur noch als diesen Zusatz. Intern bleibt der Ort, denn Anhängen, Umbenennen und Übernehmen hängen davon ab.

**Blocked by:** 01 (Herkunft im Raster anzeigen)

**Status:** ready-for-agent

- [ ] Die Kopfzeile der Session zeigt die Herkunft samt Tooltip statt des Orts
- [ ] Die Session-Auswahl zeigt die Herkunft statt des Orts
- [ ] Der Session-Umschalter zeigt die Herkunft statt des Orts (neben dem Modell)
- [ ] Alle Stellen nehmen dieselbe Formulierung wie die Kachel, also kein zweiter Weg, sie zu bilden
- [ ] Werden die Wörter für den Ort („App“, „Terminal“) in der Oberfläche nicht mehr gebraucht, sind sie aus den Texten entfernt. Was die Fehlermeldungen beim Umbenennen nutzen, bleibt
- [ ] Tests für die drei Stellen, DE und EN
