# 13: Mit der Tastatur durch die App

**What to build:** Jede Hauptaktion geht ohne Maus, auch aus einem Terminal heraus, und was nur per Ziehen oder Rechtsklick ging, hat einen zweiten Weg. Befunde U1, U20, U21.

1. **Kürzel im Menü** (U1), so gewählt, dass sie `claude` im Terminal nichts wegnehmen (Strg+Umschalt oder Alt als Zusatz, unter macOS Cmd):
   - Zurück zum Raster
   - Session wechseln … (öffnet den Umschalter mit Fokus in der Liste)
   - Nächste Session, die dich braucht
   - Daneben öffnen …
   - Ordner öffnen … (Strg+O)
   Die Wahl der Tasten steht mit Begründung unter „Comments“. Die Menü-Einträge fangen die Tasten ab, bevor xterm.js sie sieht.
2. **Kürzel sichtbar:** in den Tooltips der Knöpfe und im Menü. Die Karte „Neue Session“ nennt beide Wege: Klick oder Strg+N startet sofort, Alt+Klick oder Strg+Umschalt+N öffnet die Optionen.
3. **Zweiter Weg für Ziehen und Rechtsklick** (U20, U21):
   - Explorer-Kontextmenü: „Daneben öffnen“.
   - Kopfzeile der Datei-Vorschau: Menü mit „Im Standardprogramm öffnen“, „Im Ordner zeigen“, „Pfad kopieren“, „In Session einfügen“.
   - Dateien und Ordner aus dem Windows-Explorer aufs Terminal ziehen fügt den Pfad ein, in Anführungszeichen, wenn er Leerzeichen hat.
4. **Menüpunkte, die nichts tun können, sind aus** (U14): „Neue Session“ und „Datei suchen“ im Fenster der Startseite.
5. **Dateisuche:** Treffer aus `.git` und `node_modules` stehen hinter allen anderen.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] E2E: Aus dem Vollbild-Terminal führt jedes der fünf Kürzel zum Ziel, und in der PTY kommt dabei nichts an
- [ ] Mit echtem `claude`: Die gewählten Tasten stören keine Funktion von Claude Code (Liste der geprüften Tasten unter „Comments“)
- [ ] Jeder Knopf mit Kürzel zeigt es im Tooltip, in beiden Sprachen und mit Strg oder Cmd je System
- [ ] E2E: „Daneben öffnen“ aus dem Kontextmenü teilt die Ansicht
- [ ] Mit echtem `claude`: Datei aus dem Windows-Explorer aufs Terminal gezogen ergibt den Pfad in der Eingabe
- [ ] E2E: Suche nach einem Namen, den es im Projekt und in `node_modules` gibt, zeigt den aus dem Projekt zuerst
- [ ] `docs/user-flows.md` hat eine Tabelle aller Kürzel

## Comments

