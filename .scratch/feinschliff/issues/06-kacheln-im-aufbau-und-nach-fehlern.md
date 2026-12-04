# 06: Kacheln im Aufbau und nach Fehlern

**What to build:** Keine Kachel ist je leer. Sie zeigt einen Schritt, ein Bild oder einen Fehler mit Weg weiter, und nach einem Absturz des PTY-Helfers verbindet sich alles von selbst neu. Befunde T1, T9, T16, T15 (doppelter Text).

1. **Schritt in jeder Kachel** (T1): Solange der Aufbau einer Session nicht fertig ist, steht der laufende Schritt mittig in der Terminal-Fläche der Kachel. Gilt für neue, vorhandene und wartende Sessions. Der Text „Wartet auf Verbindung …“ steht nur dort, einmal.
2. **Fehler in der Kachel** (T1): Scheitert das Anhängen vor dem ersten Bild, zeigt die Kachel „Verbinden gescheitert“ und „Erneut versuchen“.
3. **Von selbst neu verbinden** (T9): Ist der Helfer nach einem Absturz wieder da, hängt die App alle verlorenen Terminals einmal neu an, über die Schlange aus `windows-terminal/07`. Scheitert das, bleibt der Fehler aus Punkt 2. Ein Hinweis sagt einmal je Fenster, was passiert ist und dass die Sessions weiterlaufen.
4. **Jedes Ende mit Weg weiter** (T9): Endet ein angehängtes Terminal mit einem Code ungleich 0, zeigt das Vollbild das Banner mit „Neu verbinden“. Der Knopf bekommt die Klasse der anderen Knöpfe. Endet es mit 0 im Vollbild, sagt ein Hinweis im Raster, warum die Ansicht gewechselt hat.
5. **Neue Session an ihrem Platz** (T16): Die Kachel der startenden Session läuft über `SessionTile` mit vorläufigen Daten und steht dort, wo sie nach dem Start steht. Kein doppeltes Element, kein Moment ohne Kachel.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] E2E: Umgebung mit zehn Sessions öffnen. Zu keinem Zeitpunkt hat eine Kachel eine leere Terminal-Fläche (Prüfung alle 100 ms)
- [ ] E2E: Anhängen einer Kachel scheitert. Die Kachel zeigt Meldung und Knopf, der Knopf hängt neu an
- [ ] E2E: Helfer beenden, während drei Terminals offen sind. Alle drei verbinden sich ohne Klick neu, ein Hinweis erscheint einmal
- [ ] E2E: Terminal endet mit Code 1 im Vollbild. Banner mit „Neu verbinden“ ist da und wirkt
- [ ] E2E: Während eines Starts zurück ins Raster: genau eine Kachel für die neue Session, vor und nach dem Eintreffen der ID an derselben Stelle
- [ ] Mit echtem `claude`: Helfer im Task-Manager beenden, zwei Sessions offen. Beide kommen von selbst zurück
- [ ] Unter macOS gibt es keinen Helfer: Punkt 3 ist dort ohne Wirkung, Test hält es fest

## Comments

