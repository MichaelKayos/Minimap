# 05: Aufbau: Wiederholen, Fokus, Vorab-Tippen, Grund zeigen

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

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] E2E: Anhängen scheitert, „Erneut versuchen“ zeigt wieder die Schritte, zweites Scheitern zeigt wieder Meldung und Knopf
- [ ] E2E: Klick auf die Schrittliste, dann tippen: Text kommt nach dem ersten Bild in der Session an, Fokus liegt im Terminal
- [ ] Unit-Tests für den Puffer: Einfügen, Rücktaste, Steuerzeichen, Reihenfolge mit Pfeiltasten und Esc
- [ ] Mit echtem `claude`: Schnellstart, sofort Strg+V mit mehreren Zeilen und weiter tippen. Alles steht in der Eingabe, in der richtigen Reihenfolge
- [ ] E2E: `attach` endet mit Fehlertext vor dem ersten Bild. Der Text steht am Schritt
- [ ] Unter macOS: Verhalten der Tastatur nach dem ersten Bild unverändert, Test hält es fest. Die Änderung beim Vorab-Tippen steht unter „Comments“ als nicht auf macOS geprüft

## Comments

