# 18: Links und Öffnen absichern

**What to build:** Ein Klick im Terminal oder im Explorer führt nie an einen Ort oder startet nie ein Programm, das der Nutzer vorher nicht sehen konnte. Befunde A2, A11, A12, A13, A17.

1. **Links im Terminal** (A2): `FORCE_HYPERLINK=1` macht versteckte Ziele (OSC 8) zum Normalfall, und der eigene `linkHandler` hat die Rückfrage von xterm.js ersetzt.
   - `linkHandler.hover` zeigt das echte Ziel in einem Tooltip am Link.
   - Ist der sichtbare Text nicht das Ziel, fragt ein Dialog in der App mit der vollen Adresse, bevor der Browser öffnet. Stimmen Text und Ziel überein, öffnet der Klick direkt.
   - Der Hauptprozess prüft mit `new URL()`: nur `http:` und `https:`, keine Zugangsdaten in der Adresse.
2. **Ausführbare Dateien** (A11): „Im Standardprogramm öffnen“ fragt bei `.exe`, `.bat`, `.cmd`, `.com`, `.lnk`, `.js`, `.vbs`, `.ps1`, `.msi`, `.scr`, unter macOS `.command`, `.app`, `.sh`, im Hauptprozess mit einem System-Dialog nach. Die Antwort „Im Ordner zeigen“ ist die Vorgabe.
3. **Härtung** (A12): `setPermissionCheckHandler` lehnt alles ab. Der Absender eines IPC-Aufrufs wird auch an der Adresse des Fensters geprüft. Die Zwischenablage liest nur das Fenster mit Fokus.
4. **Schemas** (A13): `count`, `size` und andere geteilte Werte einmal in `contract/values.ts`, mit Obergrenzen. Längen für `terminal.write.data`, `prompt`, `name`, `showFolders`. Ein Test hält Typ und Schema gleich (`v.InferOutput` oder Gleichheits-Test).
5. **Verlauf nur für die eigene Umgebung** (A17): `sessions.history` löst die Session über die Umgebung des Fensters auf, wie `rename` und `resume`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] E2E: Terminal gibt einen OSC-8-Link aus, dessen Text ein anderes Ziel nennt. Der Klick zeigt die Rückfrage mit dem echten Ziel, `shell.openExternal` läuft erst nach „Öffnen“
- [ ] E2E: Link, dessen Text das Ziel ist, öffnet ohne Rückfrage
- [ ] Unit-Tests im Hauptprozess: `file:`, `javascript:`, Adresse mit Zugangsdaten und kaputte Adresse werden abgelehnt
- [ ] E2E: „Im Standardprogramm öffnen“ auf einer `.bat` zeigt die Rückfrage, `shell.openPath` läuft nicht ohne Zustimmung
- [ ] Unit-Tests: zu lange Eingaben werden vom Router abgelehnt, Typ und Schema weichen nicht ab
- [ ] Unit-Test: Verlauf einer Session aus einer anderen Umgebung wird abgelehnt
- [ ] Mit echtem `claude`: einen Link ausgeben lassen und anklicken, Verhalten unter „Comments“

## Comments

