# 16: Tastatur und Umgebung: der Rest

**Früher:** `feinschliff/09`

**What to build:** Die offenen Punkte aus `terminal/06` und `terminal/07` sind erledigt oder entschieden, und die Zwischenablage hat keine Fallen mehr. Befunde T14, B11.

1. **Strg+Umschalt+C ohne Markierung** schreibt nichts in die Zwischenablage.
2. **Bild einfügen:** Mit `clipboard.availableFormats()` erkennen, wie in `terminal/07` verlangt. Echt prüfen mit einem Bild aus dem Snipping Tool und einem aus dem Browser.
3. **Nichts Einfügbares** (etwa Dateien aus dem Explorer kopiert): kurzer Hinweis statt Stille. Dateien als Pfade einfügen, wenn die Zwischenablage Pfade hergibt.
4. **Andere Layouts:** Strg+V und Strg+C auch über `event.code` erkennen (`KeyV`, `KeyC`).
5. **`CLAUDE_CODE_SCROLL_SPEED`** (offen in `terminal/06`): mit echtem `claude` und Mausrad prüfen, ob die Variable auf der `attach`-Seite wirkt. Setzen oder mit Grund lassen.
6. **Umgebung** (B11): `GIT_ASKPASS` entfernen, wenn `VSCODE_GIT_*` da war. `TERMINAL_EMULATOR` entfernen. Die Fehlermeldung von `claude stop` ohne Steuerfolgen zeigen.
7. **Echte Prüfungen aus `terminal/07` und `terminal/08`:** Markieren mit Umschalt+Ziehen und Kopieren, Rechtsklick, Teiler ziehen in geteilter Ansicht.

**Blocked by:** quality/04

**Status:** ready-for-human — Luis fügt ein Bild aus dem Snipping Tool mit Strg+V und Alt+V in eine echte Session ein

- [x] Unit-Tests: Strg+Umschalt+C ohne Markierung, `KeyV` auf fremdem Layout, Umgebung ohne `GIT_ASKPASS` und `TERMINAL_EMULATOR`
- [ ] Mit echtem `claude`: Bild aus dem Snipping Tool mit Strg+V und Alt+V eingefügt, Ergebnis unter „Comments“
- [x] Hinweis bei nicht Einfügbarem ist zu sehen, deutsch und englisch
- [x] Entscheidung zu `CLAUDE_CODE_SCROLL_SPEED` mit Beobachtung unter „Comments“, Kriterium in `terminal/06` abgehakt
- [x] Offene Kriterien „mit echtem claude“ in `terminal/07` und `terminal/08` geprüft und dort abgehakt. Was einen Menschen an der Tastatur braucht (AltGr, Tottasten), bleibt offen mit Notiz
- [x] Unter macOS ändert sich nichts: kein eigener Tasten-Handler, Test hält es fest

## Comments
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (732 Unit-Tests), `npm run test:e2e` (68 + 2), echtes `claude` 2.1.336 in `D:\Projects\test` (frisches Profil, eigener Build). Bilder unter `../quality/assets/feinschliff/09-einfuegen/`.
- **Tasten** (`terminal-keys.ts`): Strg+Umschalt+C ohne Markierung tut nichts (neue Aktion `ignore`), mit Markierung kopiert es. Strg+V/Strg+C erkennen den Buchstaben an `event.key`; ist das kein lateinischer Buchstabe (etwa Kyrillisch), zählt `event.code` (`KeyV`, `KeyC`). Dvorak bleibt beim Buchstaben. Unit-Tests dafür.
- **Abweichung bei der Bild-Erkennung:** `clipboard.availableFormats()` gibt es in Electron 45 nicht mehr (nur die asynchrone API). Stattdessen `clipboard.read()` und die Typen der Einträge (`src/main/clipboard-paste.ts`). Gemessen unter Windows: Bild (wie Snipping Tool, über .NET `SetImage`) → `image/png`; Bild mit HTML (wie aus dem Browser) → `text/html` + `image/png`; Dateien aus dem Explorer (über .NET `SetFileDropList`) → `text/uri-list` mit `file:`-Adressen, kein Text. Neuer Vertrag `clipboard.readPaste` ersetzt `hasImage`: Text → einfügen, Bild → Alt+V an claude, Dateien → Pfade (mit Leerzeichen in Anführungszeichen, durch Leerzeichen getrennt), sonst Hinweis für 3 s oben im Terminal: „Nichts zum Einfügen: …“ / „Nothing to paste: …“.
- **Echt geprüft:** Strg+V mit Bild → `[Image #1]`, Alt+V mit Bild → weiteres Bild, Bild mit HTML → weiteres Bild; claude beschrieb danach jedes Bild mit der richtigen Farbe. Claude liest die Zwischenablage selbst und braucht dafür einige Sekunden. Dateien → `D:\Projects\test\README.md C:\Windows\win.ini`. Leere Zwischenablage → Hinweis deutsch und englisch (`MINIMAP_LANGUAGE=en`), nichts an claude.
- **Nicht geprüft:** ein Bild aus dem Snipping Tool selbst. Die Bilder kamen über .NET in die Zwischenablage (Bitmap-Formate wie beim Snipping Tool, dazu ein Fall mit HTML wie aus dem Browser). Die Freigabe für das Snipping Tool blieb unbeantwortet. Darum bleibt Kriterium 2 offen.
- **Zwei Fehler beim echten Prüfen gefunden und behoben (T14):**
  1. Rechtsklick fügte doppelt ein. Claude schaltet den Mausmodus ein; xterm.js meldete die rechte Taste an claude, und claude fügt dann selbst ein. Geprüft: Mit abgefangenem Minimap-Rechtsklick fügte claude allein einmal ein. Jetzt gehen `mousedown`/`mouseup` der rechten Taste nicht mehr an xterm.js, nur der Rechtsklick von Minimap wirkt.
  2. Nach Umschalt+Ziehen hob jede Mausbewegung die Markierung auf, bevor Strg+C oder Rechtsklick kopierten. Claude meldet sich jede Bewegung (Modus 1003); xterm.js zählt die Meldung als Eingabe und hebt die Markierung auf. Jetzt gehen Bewegungen ohne gedrückte Taste nicht an claude, solange etwas markiert ist.
  E2E dafür (nachgebautes attach mit Mausmodus): Rechtsklick fügt einmal ein und meldet keine rechte Taste; Umschalt+Ziehen, Maus weiter, Rechtsklick kopiert die Markierung. Beide vorher rot, nachher grün. Echt danach: Rechtsklick fügt einmal ein; markieren, Maus bewegen, Rechtsklick oder Strg+C kopieren die Zeile, die Eingabe bleibt leer.
- **`CLAUDE_CODE_SCROLL_SPEED`: nicht gesetzt.** Gemessen mit 150 Zeilen Verlauf, Mausrad im Vollbild (je Raste ein Ereignis, `deltaY` 100): ohne Variable 3 Zeilen je Raste. Minimap mit `=3` und mit `=10` gestartet: bei einer laufenden Session (Variable nur beim `attach`) weiter 3 Zeilen je Raste; bei einer neuen Session ebenso. Die neue Session kannte die Variable nicht: Hintergrund-Sessions startet der Dienst von claude (`claude daemon`), und der lief schon vorher ohne die Variable. Minimap erreicht also nur die `attach`-Seite, und dort wirkt sie nicht.
- **Umgebung (B11):** `GIT_ASKPASS` fällt weg, wenn `VSCODE_GIT_*` da ist; ein eigenes bleibt. `TERMINAL_EMULATOR` fällt weg. Die Meldung von `claude stop` kommt ohne Steuerfolgen (`stripVTControlCharacters`). Unit-Tests.
- **Fenster und Teiler (`terminal/08`):** Maximieren, Wiederherstellen, Breite in 12 Schritten auf 2000, 3200, 800 und 1200 (per `SetWindowPos`, nicht mit der Maus am Rand), geteilte Ansicht, Teiler nach links und rechts gezogen, in geteilter Ansicht maximiert und wiederhergestellt. Nach jedem Schritt war die Trennlinie von claude so lang wie die Zeile des Terminals (z. B. 148/148, 27/27 und 80/80, 108/108 und 32/32), also kein Bild in falscher Breite.
- macOS: kein eigener Tasten-Handler (bestehender Unit-Test „hängt unter macOS keinen Handler ein“). Die neuen Maus-Abfangungen hängen am selben Handler und gibt es dort nicht. `readPaste` läuft nur über diesen Handler. Nicht auf macOS geprüft; keine Datei unter `adapters/platform/darwin*` geändert.
- Danach: Test-Sessions mit `claude stop` beendet.
- **Wer muss was tun:** Luis: einmal mit Win+Umschalt+S ein Bild ausschneiden, in einer Session Strg+V und Alt+V drücken und `[Image #n]` sehen.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
