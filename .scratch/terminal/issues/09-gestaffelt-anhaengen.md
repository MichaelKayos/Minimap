# 09: Sessions gestaffelt anhängen

**Früher:** `windows-terminal/07`

**What to build:** Öffnet der Nutzer eine Umgebung mit vielen Sessions im Hintergrund, hängt die App heute alle zugleich an (`syncWithSessions` im Store). Unter Windows heißt das je Session: ein Prozessstart von rund 100 ms, der blockiert, ein `claude attach`, und für ruhende Sessions weckt Claude Code den Prozess der Session neu. Unter Windows hängt die App darum der Reihe nach an, das Wichtigste zuerst.

1. **Reihenfolge.** Zuerst die Session im Vollbild oder in der geteilten Ansicht. Dann die Kacheln, die im sichtbaren Teil des Rasters liegen, in der Reihenfolge des Rasters. Dann der Rest.
2. **Wie viele zugleich.** Der Wert kommt von der Plattform: unter Windows 2, unter macOS unbegrenzt wie heute. Eine Session gilt als angehängt, sobald ihr erstes Stück Ausgabe da ist oder sie gescheitert ist.
3. **Vordrängeln.** Öffnet der Nutzer eine Session, die noch wartet, kommt sie sofort dran.
4. **Wartende Kacheln sagen es.** Eine Kachel, die noch nicht dran ist, zeigt den Zustand aus Ticket 06 („wartet auf Verbindung“), kein leeres Terminal.

**Blocked by:** 04

**Status:** ready-for-human — Luis: auf einem Rechner mit genug freiem Speicher eine Umgebung mit zehn Sessions öffnen und die Hauptschleife aufzeichnen (Menü Diagnose), siehe `terminal/17` und `terminal/18`.

- [x] Unit-Test für die Reihenfolge: aktive zuerst, dann sichtbare, dann der Rest. Eine angeklickte Session überholt
- [x] Unit-Test: unter macOS ist die Grenze unbegrenzt, alle Sessions hängen wie heute sofort an
- [ ] Aufzeichnung beim Öffnen einer Umgebung mit zehn Sessions unter Windows: 99 % der Schleifen des Hauptprozesses unter 50 ms. Vorher und nachher unter „Comments“
- [x] Die Session im Vollbild ist nicht später bedienbar als vor der Änderung
- [x] E2E unter Windows: zehn Sessions, alle Kacheln zeigen am Ende ihr Terminal

## Comments

- Nach etwa einer Stunde ohne Zuschauer hält Claude Code den Prozess einer Session an. Anhängen startet ihn neu. Wer eine Umgebung mit vielen alten Sessions öffnet, weckt also alle. Das ist heute auf beiden Systemen so und bleibt so. Ob Kacheln ruhender Sessions erst bei Bedarf anhängen sollen, ist eine eigene Frage für die Spezifikation (Punkt „Live-Terminal in jeder Kachel“) und nicht Teil dieses Tickets.
- Mit Ticket 08 blockiert der Prozessstart den Hauptprozess nicht mehr. Die Staffelung bleibt trotzdem sinnvoll: Sie begrenzt, wie viele `claude attach` zugleich anlaufen.
- Umgesetzt (2026-12-04): `src/renderer/src/attach-queue.ts` mit `attachLimitFor` (win32: 2, sonst unbegrenzt) und `attachQueue`. Der Store ordnet: Vollbild und zweite Hälfte (`[0]`, kommen immer sofort dran und zählen mit), sichtbare Kacheln nach Raster (`[1, i]`, IntersectionObserver in `SessionTile.vue`), der Rest (`[2, i]`). Ein Platz wird frei bei der ersten Ausgabe, beim Ende von `claude attach`, bei einem Fehler, wenn das Terminal verschwindet, und spätestens nach `SETTLE_GIVE_UP_MS` (20 s) ohne Ausgabe. Dieser Notausgang steht nicht im Ticket: Ohne ihn hielte eine stumme Session ihren Platz für immer. Der Schlüssel in der Warteschlange ist Session plus Versuch, damit „Erneut versuchen“ nicht am alten Terminal hängen bleibt.
- Wartende Kacheln zeigen „Wartet auf Verbindung …“ in der Zeile über dem Terminal und mitten auf der Terminalfläche. In der Aufzeichnung unten nicht mit eigenen Augen gesehen (zu schnell zwischen zwei Bildschirmfotos), und die E2E prüft nur das Ende, nicht den Zwischenstand.
- Aufzeichnung mit echtem `claude` 2.1.336 in `D:\Projects\test`, je einmal: Umgebung mit Diagnose-Aufzeichnung geöffnet, rund 30 s.
  - Vorher (Stand 0a404c9, 10 Sessions): 38 von 47 Sekunden mit p99 der Hauptschleife unter 50 ms (80,9 %), schlechteste 911 ms. Werte je Sekunde: 35 35 79 36 36 49 911 99 102 36 36 64 37 … 571 443 86 …. Erste Ausgabe aller zehn 1,2–1,3 s nach dem ersten Anhängen, Bild steht nach 3,0–4,9 s.
  - Nachher (10 Sessions gestartet, beim Messen liefen nur noch 9; eine hatte sich zwischen den Läufen beendet): 37 von 37 Sekunden unter 50 ms (100 %), schlechteste 45,8 ms. Erste Ausgabe paarweise nach 0,8 / 1,6 / 2,5 / 3,4 / 4,5 s, Bild steht nach 1,9–5,8 s. Die ersten beiden Kacheln stehen also früher als vorher, die letzte rund 1 s später.
  - Darum bleibt das Kriterium offen: nachher waren es neun, nicht zehn Sessions.
- Vollbild nicht gemessen: Beim Öffnen der Umgebung war keine Session im Vollbild. Nach dem Code kommt sie sofort dran (Rang `[0]`, Unit-Test „eine angeklickte Session überholt“), gemessen ist das nicht.
- E2E: 56 bestanden, 1 gescheitert (die bekannte „speichert eine Diagnoseaufzeichnung …“). Neuer Test „hängt zehn Sessions an, bis jede Kachel ihr Terminal zeigt“.
- macOS nicht geprüft; dort ist die Grenze `undefined` und jede Session kommt beim Anfordern sofort dran (Unit-Test).
- Feinschliff 23 (4. Dezember 2026): Status bleibt `ready-for-agent`. Die beiden offenen Kriterien sind Messungen; sie misst `terminal/17` (zehn Sessions, Vollbild bedienbar, während neun andere anhängen). Die wartende Kachel bekommt in `technik/28` einen eigenen E2E-Fall.
- Nachtrag 4. Dezember 2026 (Feinschliff 24, Paket, echtes `claude`, zehn Sessions): Vollbild bedienbar 1,0 bis 2,0 s nach dem Klick auf die Kachel, während die anderen anhängen (sieben Läufe: 1121, 1078, 1077, 1000, 1974, 1127, 1093 ms). Vorher (0a404c9) stand das Bild nach 3,0 bis 4,9 s; das Kriterium ist erfüllt. **Hauptschleife verfehlt:** 86 von 107 Sekunden mit p99 unter 50 ms (80 %), schlimmste Sekunde 1007 ms. In dieser Zeit war der Zusagespeicher des Rechners erschöpft (919 MB frei von 22 GB, 44 `claude.exe` mit zusammen 11 GB), `claude`-Prozesse stürzten ab (0xC0000409) und einmal scheiterte `new Worker` mit `EINVAL`. Die Messung ohne Engpass (oben, 100 %) ist damit nicht widerlegt, aber am Paket nicht bestätigt. Status bleibt; neu messen auf einem Rechner mit mehr freiem Speicher.
- Feinschliff 25 (4. Dezember 2026): Status `ready-for-human`. Gebaut ist alles; offen ist nur die Messung der Hauptschleife ohne Speicherengpass, und die braucht einen anderen Rechner.
- Gebündelt (6. Dezember 2026): Die Messung ist Teil von [Zehn Sessions auf einem Rechner mit genug Speicher messen](19-zehn-sessions-mit-genug-speicher-messen.md) und wird hier abgehakt.
