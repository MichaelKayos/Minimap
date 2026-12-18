# 03: Tests für die Lücken

**Früher:** `technik/28`, davor `feinschliff/21`

**What to build:** Die Stellen mit der meisten Logik und den wenigsten Tests sind abgedeckt, und E2E prüft die Zustände, die in dieser Review von Hand gefunden wurden. Befunde Q8, Q10. Tests, die zu einem anderen Ticket gehören, entstehen dort. Hier kommt, was übrig bleibt.

1. **Unit-Tests**, in dieser Reihenfolge:
   - `src/renderer/src/stores/terminals.ts`: Aufbau je Session, Rang beim Anhängen, Beenden und Fortsetzen.
   - `src/main/terminals.ts`: Besitz, Schreiben und Größe von einem fremden Fenster, Ende.
   - `src/main/ipc/routes/terminal.ts`: die Kette der Entscheidungen beim Anhängen.
   - `src/main/resume.ts`.
   - `src/main/language.ts` und `json-file.ts`: Sprache merken und wieder lesen (offenes Kriterium in `app-rahmen/06`).
   - `src/main/explorer/entries.ts` und `src/main/folders.ts`: Pfade außerhalb, `..`, Laufwerk wechseln, UNC, Verknüpfung nach außen. Direkt, nicht über die Vorschau.
   - `src/main/windows.ts`: Navigation und neue Fenster abgelehnt.
   - `src/renderer/src/fuzzy.ts`.
2. **E2E**, was fehlt: wartende Kachel, Sprache bleibt nach Neustart, Start mit `MINIMAP_LANGUAGE=en`, weniger Bewegung (`prefers-reduced-motion`: kein Überblenden, kein drehender Kreis), fehlendes mitgeliefertes ConPTY.
3. **Der zeitweise rote Fall** „beendet eine Session über … auf der Kachel“: Ursache finden und beheben. Kein Wiederholen als Lösung.
4. **Übersprungene Tests sichtbar:** `npm run check` nennt am Ende die Zahl der übersprungenen Tests und warum (Plattform, Rechte für Verknüpfungen).
5. **Fake näher am Echten:** Der nachgebaute `attach` im E2E kann synchronisierte Ausgabe (`ESC[?2026h/l`), neu zeichnen nach Größenänderung und die Platzhalter-Zeilen aus Ticket 04. Als Schalter, damit bestehende Fälle bleiben.

**Blocked by:** sessions/30, sessions/31

**Status:** resolved

- [x] Für jede der acht Stellen gibt es Tests, Zahl der Tests vorher und nachher unter „Comments“
- [x] Die fünf E2E-Fälle sind da und grün
- [x] Der zeitweise rote Fall: Ursache unter „Comments“, zwanzig Läufe hintereinander grün
- [x] `npm run check` nennt die übersprungenen Tests
- [x] E2E dreimal hintereinander grün
- [x] Offene Kriterien in `app-rahmen/06` und `sessions/28` (weniger Bewegung, vorhandene Session öffnen), die damit belegt sind, sind dort abgehakt

## Comments

- Umgesetzt 4. Dezember 2026, nach der Anweisung „Tickets am Stück, E2E am Ende“: Je Teil liefen nur die neuen Fälle einzeln (`MINIMAP_E2E_GREP`, `--stage=`); die volle Suite dreimal folgt in der Schlussrunde (Ticket security/01).
- **Unit-Tests, Zahl vorher → nachher:** `renderer/stores/terminals.ts` 0 → 19 (neu `terminals.test.ts`: Aufbau je Session, Rang beim Anhängen, Beenden und Fortsetzen); `main/terminals.ts` 5 → 9 (Besitz, Schreiben und Größe aus fremdem Fenster, Ende); `ipc/routes/terminal.ts` 1 → 11 (Kette beim Anhängen); `resume.ts` 2 → 16; `language.ts` 0 → 4 und `json-file.ts` 2 → 6 (Sprache merken und wieder lesen); `explorer/entries.ts` und `folders.ts` 0 → 7 (außerhalb, `..`, anderes Laufwerk, UNC, Verknüpfung nach außen, direkt); `windows.ts` 0 → 3 (die beiden Wächter stehen jetzt in `window-guards.ts`, ohne Electron prüfbar, Verhalten gleich); `fuzzy.ts` 0 → 7. Gesamt: 914 grün, 7 übersprungen.
- **Übersprungene Tests:** `tests/skipped-reporter.ts` (in `vitest.config.ts`) listet am Ende von `npm run test` jeden übersprungenen Fall mit Grund. Die Gründe stehen in den Tests (`skip('…')`): Windows kennt kein `mkfifo`, Datei-Symlinks brauchen Rechte, `chmod` sperrt unter Windows nicht.
- **E2E, neu:**
  - Wartende Kachel: `zoegert` im nachgebauten `attach` hält den Platz, bis der Test ihn freigibt. Unter Windows wartet die dritte Kachel, zeigt „Wartet auf Verbindung …“ genau einmal (T15) und hängt danach an.
  - Sprache bleibt: neue Stufe `sprache` (ohne `MINIMAP_LANGUAGE`). Menü → English, `settings.json` hat `en`, Neustart mit demselben Profil (`reloadSession`), Startseite „Home“, `lang="en"`. Nach dem Neustart verbindet sich `browser.electron` nicht neu (gemessen); darum prüft der Fall danach nur die Seite, nicht das Menü.
  - Start mit `MINIMAP_LANGUAGE=en`: neue Stufe `englisch`, Startseite und Menü englisch.
  - Weniger Bewegung: `Emulation.setEmulatedMedia` mit `prefers-reduced-motion: reduce`. Geprüft über `document.getAnimations()` und die Übergangsdauer von `.host`: ohne Einstellung pulsiert der Rahmen der wartenden Session (die Prüfung sieht also Bewegung), mit Einstellung bewegt sich nichts, auch nicht im Vollbild einer anhängenden Session mit laufendem Schritt (sonst drehender Kreis). Dort stehen auch genau die zwei letzten Schritte.
  - Fehlendes mitgeliefertes ConPTY (echte Stufe): `OpenConsole.exe` wird umbenannt, die App neu gestartet; `main.log` hat „Mitgeliefertes ConPTY fehlt …“, das Terminal zeigt die Ausgabe mit dem ConPTY von Windows. Die Datei kommt im `finally` zurück.
- **Befund dabei:** Fehlt die Datei erst, *nachdem* der Helfer sein erstes Terminal gestartet hat, scheitert jedes weitere mit „Cannot launch conpty“: Der Helfer prüft nur einmal (`windows-pty-host.ts`, `if (!conpty)`). Im Betrieb verschwindet die Datei nicht; nicht behoben, hier notiert.
- **Nachgebautes `attach` näher am echten:** Schalter `echt` (Kennung `echt…`): Platzhalter „Starting background service…“ und „Attaching…“ im zweiten Bildschirm, dann jedes Bild in `ESC[?2026h` … `ESC[?2026l`, nach jeder Größenänderung neu. Neuer Fall: Bild steht ohne Platzhalter, nach `setSize` des Fensters zeichnet `attach` in der neuen Größe. Bestehende Fälle nutzen andere Kennungen und bleiben unverändert.
- **Der zeitweise rote Fall „beendet eine Session über das Quadrat auf der Kachel“:** Zwei belegte Ursachen aus der Geschichte, beide behoben: (1) Stand 7ad425a (architecture/05): „Die Kachel zeigt ihr Terminal nicht“ nach 30 s; installiert war damals node-pty 1.1.0, dessen Helfer abstürzte (behoben mit der Beta, Feinschliff 01). (2) Stand aa36932 (sessions/28): Der Klick kam, bevor der Hauptprozess das Terminal der Kachel kannte (`hasTerminalWork` in `stop-from-window.ts` falsch), darum keine Rückfrage und der Test wartete vergeblich auf den Dialog; seit Feinschliff 16 wartet der Fall auf das Bild der Kachel. Nachgestellt habe ich keine der beiden: 8 Läufe einzeln, 20 Läufe zusammen mit dem Fall davor („filtert das Raster“, dieselbe Session …0003), und 8 Läufe ohne das Warten (Gegenprobe) waren grün. Die Gegenprobe zeigt, dass das Fenster für (2) heute klein ist; erzwungen habe ich es nicht.
- `MINIMAP_E2E_GREP` (Titel als Muster) und `--stage=<fake|real|sprache|englisch>` in `tests/e2e/run.mjs` erlauben einzelne Fälle und Stufen.
- Offen: E2E dreimal hintereinander (Schlussrunde). In `app-rahmen/06` ist „Wahl bleibt nach Neustart“ abgehakt (Ticket damit `resolved`), in `sessions/28` „vorhandene Session öffnen“ und „weniger Bewegung“.
- Abschluss 4. Dezember 2026 (Feinschliff 25): `npm run check:full` grün (919 Unit-Tests, E2E aller vier Stufen, `build:win`, Rauchtest des Pakets), danach `npm run test:e2e` zweimal; alle drei E2E-Läufe grün mit je 96 Fällen (91 + 3 + 1 + 1), auf `706cac6`. Der zeitweise rote Fall „beendet eine Session über das Quadrat auf der Kachel“: Ursachen oben (Helfer von node-pty 1.1.0; Klick vor `hasTerminalWork`), 20 Läufe hintereinander zusammen mit dem Nachbarfall grün (siehe oben); in den drei vollen Läufen grün. Vorher waren in der vollen Suite zwei andere Fälle rot, beide abhängig vom Fall davor (eine Kachel der vorigen Session stand noch, eine Liste schloss sich durch späten Fokus); behoben in `706cac6`, danach die drei grünen Läufe.
