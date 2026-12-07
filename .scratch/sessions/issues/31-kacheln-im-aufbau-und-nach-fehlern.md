# 31: Kacheln im Aufbau und nach Fehlern

**Früher:** `feinschliff/06`

**What to build:** Keine Kachel ist je leer. Sie zeigt einen Schritt, ein Bild oder einen Fehler mit Weg weiter, und nach einem Absturz des PTY-Helfers verbindet sich alles von selbst neu. Befunde T1, T9, T16, T15 (doppelter Text).

1. **Schritt in jeder Kachel** (T1): Solange der Aufbau einer Session nicht fertig ist, steht der laufende Schritt mittig in der Terminal-Fläche der Kachel. Gilt für neue, vorhandene und wartende Sessions. Der Text „Wartet auf Verbindung …“ steht nur dort, einmal.
2. **Fehler in der Kachel** (T1): Scheitert das Anhängen vor dem ersten Bild, zeigt die Kachel „Verbinden gescheitert“ und „Erneut versuchen“.
3. **Von selbst neu verbinden** (T9): Ist der Helfer nach einem Absturz wieder da, hängt die App alle verlorenen Terminals einmal neu an, über die Schlange aus `terminal/09`. Scheitert das, bleibt der Fehler aus Punkt 2. Ein Hinweis sagt einmal je Fenster, was passiert ist und dass die Sessions weiterlaufen.
4. **Jedes Ende mit Weg weiter** (T9): Endet ein angehängtes Terminal mit einem Code ungleich 0, zeigt das Vollbild das Banner mit „Neu verbinden“. Der Knopf bekommt die Klasse der anderen Knöpfe. Endet es mit 0 im Vollbild, sagt ein Hinweis im Raster, warum die Ansicht gewechselt hat.
5. **Neue Session an ihrem Platz** (T16): Die Kachel der startenden Session läuft über `SessionTile` mit vorläufigen Daten und steht dort, wo sie nach dem Start steht. Kein doppeltes Element, kein Moment ohne Kachel.

**Blocked by:** 30

**Status:** resolved

- [x] E2E: Umgebung mit zehn Sessions öffnen. Zu keinem Zeitpunkt hat eine Kachel eine leere Terminal-Fläche (Prüfung alle 100 ms)
- [x] E2E: Anhängen einer Kachel scheitert. Die Kachel zeigt Meldung und Knopf, der Knopf hängt neu an
- [x] E2E: Helfer beenden, während drei Terminals offen sind. Alle drei verbinden sich ohne Klick neu, ein Hinweis erscheint einmal
- [x] E2E: Terminal endet mit Code 1 im Vollbild. Banner mit „Neu verbinden“ ist da und wirkt
- [x] E2E: Während eines Starts zurück ins Raster: genau eine Kachel für die neue Session, vor und nach dem Eintreffen der ID an derselben Stelle
- [x] Mit echtem `claude`: Helfer im Task-Manager beenden, zwei Sessions offen. Beide kommen von selbst zurück
- [x] Unter macOS gibt es keinen Helfer: Punkt 3 ist dort ohne Wirkung, Test hält es fest

## Comments
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (711 Unit-Tests), `npm run test:e2e` (64 + 2), Helfer-Absturz mit echtem `claude` in `D:\Projects\test`.
- T1: Die Terminal-Fläche jeder Kachel trägt bis zum Bild eine Fläche mit dem laufenden Schritt, „Wartet auf Verbindung …“ (nur dort, die Zeile unter dem Terminal ist weg) oder „Verbinden gescheitert“ mit „Erneut versuchen“. Ohne Aufbau steht „Terminal wird verbunden …“. E2E prüft bei zehn Sessions alle 100 ms, dass jede Fläche Bild oder Text hat.
- T16: `raster-tiles.ts` legt die startende Session als vorläufige `SessionTile` an den Platz ihres erwarteten Status (mit Auftrag „läuft“, sonst „frei“). Der Schlüssel hängt am Klick (`start-<Zeit>`), darum bleibt es beim Eintreffen der ID dasselbe Element. Das eigene `.starting-tile`-Element in `EnvironmentView` ist weg. E2E: Kachel markiert, vor und nach der ID dieselbe Kachel an derselben Stelle, genau eine mehr im Raster.
- T9: `reconnect.ts` entscheidet: Nur Code `CONNECTION_LOST_EXIT_CODE` (-1000) und nur einmal je Abbruch verbindet von selbst neu, über `retryAttach` und damit über die Schlange. Das Bild setzt das zurück. Der Hinweis kommt einmal je Fenster, steht 10 s und hat „Schließen“. Endet ein Terminal mit 0 im Vollbild, sagt ein Hinweis im Raster, warum (ohne E2E, nur von Hand im Code verfolgt).
- Beim E2E zum Absturz gefunden und behoben: Das Terminal des alten Versuchs meldete seinen Abbruch nach `retryAttach` an den Aufbau des neuen Versuchs, alle Kacheln standen danach auf „gescheitert“. `buildProgress` nimmt jetzt den Versuch mit und überhört ältere. Außerdem ließ der Stapel unten rechts (`pointer-events: none`) keinen Klick auf „Schließen“ durch; der Hinweis nimmt Klicks jetzt an.
- Mit echtem `claude` 2.1.336: zwei neue Sessions, Helfer-Prozess (`node.mojom.NodeService`) per `Stop-Process -Force` beendet, wie „Task beenden“. Nach 2 s Hinweis, die Kacheln zeigten „Terminal wird verbunden …“ / „Claude Code wird geladen …“, nach 3 s wieder beide Bilder, ohne Klick. Ein neuer Helfer lief, weiter zwei `attach`. Danach App geschlossen, beide Sessions mit `claude stop` beendet, Daemon weg.
- Auffällig, nicht geändert: Eine neue Session ohne Titel heißt nach dem Neuverbinden „–“ statt „Neue Session“, weil ihr neuer Aufbau nicht mehr als frischer Start gilt. Das entspricht der Anzeige jeder anderen Session ohne Titel, etwa nach einem Neustart der App.
- macOS: Es gibt keinen Helfer; `reconnects` greift nur bei -1000, das unter macOS nie entsteht. `reconnect.test.ts` hält fest, dass Codes 0–255 nie neu verbinden. Die E2E zum Absturz läuft nur unter Windows. Keine Datei unter `adapters/platform/darwin*` geändert.
