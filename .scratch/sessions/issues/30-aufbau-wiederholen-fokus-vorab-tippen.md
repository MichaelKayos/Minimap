# 30: Aufbau: Wiederholen, Fokus, Vorab-Tippen, Grund zeigen

**Früher:** `feinschliff/05`

**What to build:** Im Aufbau geht nichts verloren: kein Tastendruck, kein Fokus, kein Fehlergrund, und „Erneut versuchen“ zeigt wieder Schritte. Befunde T2, T3, T4, T8.

1. **Wiederholen** (T2): `buildEnded` im `onUnmounted` der alten Ansicht löscht keinen Aufbau, der zu einem neueren Versuch gehört. Aufbau nach Versuch schlüsseln oder den Versuch mitgeben.
2. **Fokus** (T3): Ein Klick auf die Schrittliste lässt den Fokus beim Terminal oder leitet Tasten in den Puffer des Aufbaus. Wird das Terminal sichtbar, läuft `activate()`.
3. **Vorab-Tippen** (T4):
   - Strg+V (unter macOS Cmd+V) vor der ID fügt den Text der Zwischenablage in den Puffer.
   - Rücktaste löscht im Puffer. Andere Steuerzeichen fallen weg.
   - Nur echte Antworten des Terminals (DA, DSR, Fokus) gehen sofort durch. Alles andere bleibt in der Reihenfolge.
   - Unter macOS zählen Zeichen mit Wahltaste (`@ [ ] { } |` auf deutscher Tastatur).
   - Eine blasse Zeile unter den Schritten zeigt, was schon getippt ist.
4. **Grund zeigen** (T8): Endet `claude attach` vor dem ersten Bild, stehen die nicht leeren Zeilen des Terminals als Text am gescheiterten Schritt, darunter „Erneut versuchen“.

**Blocked by:** 29

**Status:** resolved

- [x] E2E: Anhängen scheitert, „Erneut versuchen“ zeigt wieder die Schritte, zweites Scheitern zeigt wieder Meldung und Knopf
- [x] E2E: Klick auf die Schrittliste, dann tippen: Text kommt nach dem ersten Bild in der Session an, Fokus liegt im Terminal
- [x] Unit-Tests für den Puffer: Einfügen, Rücktaste, Steuerzeichen, Reihenfolge mit Pfeiltasten und Esc
- [x] Mit echtem `claude`: Schnellstart, sofort Strg+V mit mehreren Zeilen und weiter tippen. Alles steht in der Eingabe, in der richtigen Reihenfolge
- [x] E2E: `attach` endet mit Fehlertext vor dem ersten Bild. Der Text steht am Schritt
- [x] Unter macOS: Verhalten der Tastatur nach dem ersten Bild unverändert, Test hält es fest. Die Änderung beim Vorab-Tippen steht unter „Comments“ als nicht auf macOS geprüft

## Comments
- Umgesetzt 2026-12-04. Geprüft: `npm run check` (703 Unit-Tests), `npm run test:e2e` (60 + 2), Vorab-Einfügen mit echtem `claude` 2.1.336 in `D:\Projects\test`.
- T2: `buildEnded(sessionId, attempt)` löscht nur den Aufbau des aktuellen Versuchs; das alte Terminal räumt beim Neuversuch nicht mehr den neuen Aufbau weg. E2E mit nachgebautem `attach`, das nach 800 ms mit Grund aufgibt (`scheitert…` in `terminal-fixture.cjs`): Meldung, „Erneut versuchen“, wieder Schritte, wieder Meldung und Knopf.
- T3: Ein Klick auf die Schritte nimmt dem Terminal nicht den Fokus (nur Meldung und Knöpfe eines gescheiterten Schritts nehmen ihn); vor der ID behält die Schrittliste die Tastatur. Steht das Bild, läuft `activate()`. Tasten auf der Schrittliste nach der ID gehen in den Puffer dieser Session.
- T4: Puffer in `start-steps.ts` (`earlyInput`, `addTyped`, `isPasteKey`, `typeAheadKeysFor`). Nur Antworten des Terminals (DA1/DA2, DSR/CPR, Fokus, DECRQM, OSC, DCS) gehen sofort durch; Pfeile, Esc und andere Steuerzeichen fallen weg, Rücktaste löscht, Eingefügtes behält seine Zeilen. Strg+V (macOS: Cmd+V) vor der ID liest die Zwischenablage in den Puffer. Unter macOS zählen Zeichen mit Wahltaste. Eine blasse Zeile unter den Schritten zeigt den Puffer.
- Mit echtem `claude`: Klick auf „Neue Session“, nach 150 ms Strg+V mit drei Zeilen, dann „ und weiter“ getippt. In der Eingabe von Claude Code stand danach „Erste Zeile / Zweite Zeile / Dritte Zeile und weiter“, Fokus im Terminal. Bild: `../technik/assets/feinschliff/05-einfuegen-vorab.jpg`. Getippt wurde über das DevTools-Protokoll (echte Tastenereignisse im Fenster), nicht per Hand.
- T8: Endet `attach` vor dem ersten Bild, stehen die nicht leeren Zeilen des Terminals ohne Platzhalter („Attaching…“) am Schritt, darunter die bisherige Meldung mit Code.
- E2E-Fall „Fortschritt beim Beenden“ wartet jetzt erst aufs Anhängen, dann klickt er die Kachel: Nach dem neuen Fall mit derselben Session kam der Klick sonst, bevor die App sie wieder im Hintergrund sah.
- macOS: Die Änderung beim Vorab-Tippen (Wahltaste, Cmd+V) ist nicht auf macOS geprüft. Nach dem ersten Bild geht jede Eingabe unverändert durch; der Test `routeInput` hält das fest, dazu der bestehende Test, dass macOS keine eigenen Tasten abfängt.
