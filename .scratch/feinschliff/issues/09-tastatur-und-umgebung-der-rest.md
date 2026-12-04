# 09: Tastatur und Umgebung: der Rest

**What to build:** Die offenen Punkte aus `windows-terminal/03` und `/04` sind erledigt oder entschieden, und die Zwischenablage hat keine Fallen mehr. Befunde T14, B11.

1. **Strg+Umschalt+C ohne Markierung** schreibt nichts in die Zwischenablage.
2. **Bild einfügen:** Mit `clipboard.availableFormats()` erkennen, wie in `windows-terminal/04` verlangt. Echt prüfen mit einem Bild aus dem Snipping Tool und einem aus dem Browser.
3. **Nichts Einfügbares** (etwa Dateien aus dem Explorer kopiert): kurzer Hinweis statt Stille. Dateien als Pfade einfügen, wenn die Zwischenablage Pfade hergibt.
4. **Andere Layouts:** Strg+V und Strg+C auch über `event.code` erkennen (`KeyV`, `KeyC`).
5. **`CLAUDE_CODE_SCROLL_SPEED`** (offen in `windows-terminal/03`): mit echtem `claude` und Mausrad prüfen, ob die Variable auf der `attach`-Seite wirkt. Setzen oder mit Grund lassen.
6. **Umgebung** (B11): `GIT_ASKPASS` entfernen, wenn `VSCODE_GIT_*` da war. `TERMINAL_EMULATOR` entfernen. Die Fehlermeldung von `claude stop` ohne Steuerfolgen zeigen.
7. **Echte Prüfungen aus `windows-terminal/04` und `/05`:** Markieren mit Umschalt+Ziehen und Kopieren, Rechtsklick, Teiler ziehen in geteilter Ansicht.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unit-Tests: Strg+Umschalt+C ohne Markierung, `KeyV` auf fremdem Layout, Umgebung ohne `GIT_ASKPASS` und `TERMINAL_EMULATOR`
- [ ] Mit echtem `claude`: Bild aus dem Snipping Tool mit Strg+V und Alt+V eingefügt, Ergebnis unter „Comments“
- [ ] Hinweis bei nicht Einfügbarem ist zu sehen, deutsch und englisch
- [ ] Entscheidung zu `CLAUDE_CODE_SCROLL_SPEED` mit Beobachtung unter „Comments“, Kriterium in `windows-terminal/03` abgehakt
- [ ] Offene Kriterien „mit echtem claude“ in `windows-terminal/04` und `/05` geprüft und dort abgehakt. Was einen Menschen an der Tastatur braucht (AltGr, Tottasten), bleibt offen mit Notiz
- [ ] Unter macOS ändert sich nichts: kein eigener Tasten-Handler, Test hält es fest

## Comments

