# 07: Sessions gestaffelt anhängen

**What to build:** Öffnet der Nutzer eine Umgebung mit vielen Sessions im Hintergrund, hängt die App heute alle zugleich an (`syncWithSessions` im Store). Unter Windows heißt das je Session: ein Prozessstart von rund 100 ms, der blockiert, ein `claude attach`, und für ruhende Sessions weckt Claude Code den Prozess der Session neu. Unter Windows hängt die App darum der Reihe nach an, das Wichtigste zuerst.

1. **Reihenfolge.** Zuerst die Session im Vollbild oder in der geteilten Ansicht. Dann die Kacheln, die im sichtbaren Teil des Rasters liegen, in der Reihenfolge des Rasters. Dann der Rest.
2. **Wie viele zugleich.** Der Wert kommt von der Plattform: unter Windows 2, unter macOS unbegrenzt wie heute. Eine Session gilt als angehängt, sobald ihr erstes Stück Ausgabe da ist oder sie gescheitert ist.
3. **Vordrängeln.** Öffnet der Nutzer eine Session, die noch wartet, kommt sie sofort dran.
4. **Wartende Kacheln sagen es.** Eine Kachel, die noch nicht dran ist, zeigt den Zustand aus Ticket 06 („wartet auf Verbindung“), kein leeres Terminal.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unit-Test für die Reihenfolge: aktive zuerst, dann sichtbare, dann der Rest. Eine angeklickte Session überholt
- [ ] Unit-Test: unter macOS ist die Grenze unbegrenzt, alle Sessions hängen wie heute sofort an
- [ ] Aufzeichnung beim Öffnen einer Umgebung mit zehn Sessions unter Windows: 99 % der Schleifen des Hauptprozesses unter 50 ms. Vorher und nachher unter „Comments“
- [ ] Die Session im Vollbild ist nicht später bedienbar als vor der Änderung
- [ ] E2E unter Windows: zehn Sessions, alle Kacheln zeigen am Ende ihr Terminal

## Comments

- Nach etwa einer Stunde ohne Zuschauer hält Claude Code den Prozess einer Session an. Anhängen startet ihn neu. Wer eine Umgebung mit vielen alten Sessions öffnet, weckt also alle. Das ist heute auf beiden Systemen so und bleibt so. Ob Kacheln ruhender Sessions erst bei Bedarf anhängen sollen, ist eine eigene Frage für die Spezifikation (Punkt „Live-Terminal in jeder Kachel“) und nicht Teil dieses Tickets.
- Mit Ticket 08 blockiert der Prozessstart den Hauptprozess nicht mehr. Die Staffelung bleibt trotzdem sinnvoll: Sie begrenzt, wie viele `claude attach` zugleich anlaufen.
