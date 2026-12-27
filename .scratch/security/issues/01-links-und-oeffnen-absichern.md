# 01: Links und Öffnen absichern

**Früher:** `technik/25`, davor `feinschliff/18`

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

**Status:** resolved

- [x] E2E: Terminal gibt einen OSC-8-Link aus, dessen Text ein anderes Ziel nennt. Der Klick zeigt die Rückfrage mit dem echten Ziel, `shell.openExternal` läuft erst nach „Öffnen“
- [x] E2E: Link, dessen Text das Ziel ist, öffnet ohne Rückfrage
- [x] Unit-Tests im Hauptprozess: `file:`, `javascript:`, Adresse mit Zugangsdaten und kaputte Adresse werden abgelehnt
- [x] E2E: „Im Standardprogramm öffnen“ auf einer `.bat` zeigt die Rückfrage, `shell.openPath` läuft nicht ohne Zustimmung
- [x] Unit-Tests: zu lange Eingaben werden vom Router abgelehnt, Typ und Schema weichen nicht ab
- [x] Unit-Test: Verlauf einer Session aus einer anderen Umgebung wird abgelehnt
- [x] Mit echtem `claude`: einen Link ausgeben lassen und anklicken, Verhalten unter „Comments“

## Comments

- Umgesetzt: `src/renderer/src/terminal-links.ts` (`linkNamesTarget`, `textInRange`) und `LinkQuestionDialog.vue`; Tooltip und Dialog hängen per Teleport an `body`. „Abbrechen“ hat den Fokus, Esc und ✕ zählen als Nein, danach geht der Fokus zurück ins Terminal (erst nach dem Schließen, solange der modale Dialog offen ist, nimmt xterm ihn nicht an; im E2E geprüft). Als „Text nennt das Ziel“ gilt: der sichtbare Text ist die Adresse selbst, auch ohne `https://` oder mit Schrägstrich am Ende. Links, die xterm selbst im Text findet (WebLinksAddon), öffnen weiter direkt, dort ist der Text das Ziel.
- `src/main/external-url.ts`: `setWindowOpenHandler` gibt nur `http:`/`https:` ohne Zugangsdaten an `shell.openExternal`, sonst nichts.
- A11: `src/main/explorer/open-entry.ts`, Endungen je System (`startsProgram`), geprüft werden Verweis und Ziel eines Symlinks. Knöpfe: „Im Datei-Explorer zeigen“ (Vorgabe, macOS „Im Finder zeigen“), „Öffnen“, „Abbrechen“. Gilt auch für „Öffnen“ aus der Vorschau.
- A12: `setPermissionCheckHandler(() => false)` in `compose.ts`. `fromAppWindow` prüft zusätzlich `senderFrame.url` gegen die eigene `index.html` bzw. den Dev-Server (`src/main/app-page.ts`, Groß-/Kleinschreibung bei `file:` egal, Hash und Query ignoriert). Die Zwischenablage liefert einem Fenster ohne Fokus `''` bzw. „nichts“, nicht einen Fehler.
- A13: Obergrenzen in `contract/values.ts`: Terminal-Text 1 000 000 Zeichen, Prompt 100 000, Name 1000, Pfad 4096, gezeigte Ordner 10 000, Spalten/Zeilen 1000, Session-ID 200. `values.test.ts` prüft mit `expectTypeOf`, dass `v.InferOutput` und die geteilten Typen gleich sind.
- A17: `src/main/session-history.ts`; ohne Transkript in der Umgebung des Fensters wird das Transkript gar nicht gelesen.
- Echtes `claude` (v2.1.336, D:\Projects\test, 2026-12-04, gebaute App mit `electron .`): auf die Bitte, `[docs.example.com/hilfe](https://example.org/ziel) und https://example.com/gleich` auszugeben, schrieb claude `docs.example.com/hilfe` unterstrichen als OSC-8-Link (dank `FORCE_HYPERLINK=1`) und die zweite Adresse als Text. Darüberfahren zeigte `https://example.org/ziel` am Link; der Klick öffnete „Link öffnen?“ mit `https://example.org/ziel` und „Text im Terminal: docs.example.com/hilfe“, Fokus auf „Abbrechen“; Esc schloss ohne Öffnen. Der Klick auf `https://example.com/gleich` öffnete direkt. `window.open` war dabei im Renderer abgefangen, damit kein Browser aufging. Die Fokus-Rückkehr nach Esc fehlte in diesem Lauf noch und wurde danach behoben (E2E prüft sie). Session 86e129d8 mit `claude stop` beendet.
- macOS: kein `adapters/platform/darwin*.ts` angefasst. Die macOS-Endungen (`.command`, `.app`, `.sh`) und der Finder-Knopf sind nur per Unit-Test geprüft, nicht auf einem Mac.
