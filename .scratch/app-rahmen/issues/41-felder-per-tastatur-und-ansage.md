---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 41: Felder per Tastatur, Esc und Ansage

**What to build:** Zwischen den Feldern lässt sich mit Cmd/Ctrl+Alt+Pfeil wechseln, Cmd/Ctrl+Shift+W schließt das aktive Feld. Esc schließt nie ein Feld. Ein Wechsel des aktiven Feldes wird angesagt.

**Type:** task

**Blocked by:** 38, 42, 43

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Tastatur und Ansage“. Entscheidungen 13, 15 und 16 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

Heute gibt es kein Kürzel zum Wechseln der Hälfte, nur Klick und Fokus. Esc in einer geteilten Datei oder Leseansicht schließt die Hälfte (`preview/escape.ts`). Unter Windows und Linux geht Ctrl+Alt in `terminal-keys.ts` immer an xterm durch, wegen AltGr. Die Kürzel stehen in `shared/menu-keys.ts`.

## Was gebaut wird

1. **Nachbarfeld:**
   - Cmd+Alt+Pfeil (macOS) beziehungsweise Ctrl+Alt+Pfeil (Windows, Linux) macht das Nachbarfeld in Pfeilrichtung aktiv.
   - Gemeint ist das Feld, das an der Mitte der Kante des aktiven Feldes angrenzt. Ohne Nachbarn passiert nichts.
   - Ist ein Feld vergrößert (42), stellt das Kürzel zuerst die Anordnung wieder her.
   - Rollt der Hauptbereich (38), wird das neue aktive Feld ins Bild gerollt.
   - Die App fängt das vor dem Terminal ab. In `terminal-keys.ts` gehen nur Pfeiltasten mit Ctrl+Alt nicht mehr durch; AltGr-Zeichen bleiben beim Terminal.
2. **Schließen:** Cmd/Ctrl+Shift+W schließt das aktive Feld, wie ✕. Cmd/Ctrl+W bleibt beim Fenster.
3. **Menü „Gehe zu“** (`shared/menu-keys.ts`; Cmd/Ctrl+Shift+D ist dort heute `openBeside` und wird in 38 zu „Rechts teilen“; Shift+U, Shift+W, Shift+M und Alt+Pfeil sind frei; Cmd/Ctrl+W und Cmd/Ctrl+M bleiben bei den Rollen `close` und `minimize`): Alle Kürzel des Plans stehen dort: D, U, W, M, Nachbarfeld in vier Richtungen. Sie stehen auch in der Liste der Kürzel in der Spezifikation Session-App, Abschnitt 10.
4. **Esc:**
   - In einer Datei oder Leseansicht hebt Esc das vorübergehende Vollbild auf (das baut 42) und führt sonst zurück zum Raster, ohne Rückfrage und ohne Abbau der Anordnung (das baut 43).
   - Esc schließt nie ein Feld.
   - Im Terminal bleibt Esc bei claude. Dialoge, Suche und Picker fangen Esc wie heute zuerst.
5. **Ansage:**
   - Wird ein anderes Feld aktiv (Klick, Kürzel, Ersetzen), sagt die App über den vorhandenen Ansager „Feld <n> von <m>: <Titel>, <Status>“ an, bei einer Datei mit ihrem Namen.
   - Gezählt wird in Lesereihenfolge (oben links nach unten rechts).
6. **Hervorhebung:** Das aktive Feld ist sichtbar hervorgehoben, nicht nur durch Farbe (Rahmen und Kopfzeile). Bei reduzierter Bewegung gibt es keine Animation.

## Abnahmekriterien

- [ ] Cmd/Ctrl+Alt+Pfeil wechselt in alle vier Richtungen zum angrenzenden Feld, auch aus einem Terminal heraus; ohne Nachbarn nichts (Unit-Test „Nachbar in Richtung“, E2E aus einem Terminal)
- [ ] Cmd/Ctrl+Alt+Pfeil aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her
- [ ] Rollt der Hauptbereich, ist das neu aktive Feld nach dem Wechsel im Bild
- [ ] AltGr-Zeichen (`\ [ ] { } @ | ~` auf deutscher Tastatur) kommen unter Windows weiter im Terminal an (Unit-Test in `terminal-keys`)
- [ ] Cmd/Ctrl+Shift+W schließt das aktive Feld mit Rückfrage bei ungespeicherten Änderungen; Cmd/Ctrl+W schließt weiter das Fenster
- [ ] Esc schließt in keinem Fall ein Feld; in Datei oder Leseansicht führt es ohne Rückfrage zurück zum Raster, und die Anordnung bleibt; im Terminal geht es an claude (E2E mit `npm run test:e2e`)
- [ ] Der Wechsel des aktiven Feldes wird angesagt, mit Nummer, Zahl der Felder, Titel und Status als Wort
- [ ] Alle Kürzel stehen im Menü „Gehe zu“ und in Abschnitt 10 der Spezifikation Session-App
- [ ] Von Hand auf dem Mac: Cmd+Alt+Pfeil, Cmd+Shift+D/U/W/M und die Bedienung am Bildschirm, Ergebnis unter Comments
- [ ] Von Hand unter Windows: Ctrl+Alt+Pfeil löst keine Drehung des Bildschirms aus und erreicht die App; sonst Befund unter Comments und Frage an den Nutzer nach einem Ersatz
- [ ] `npm run check` grün

## Comments
