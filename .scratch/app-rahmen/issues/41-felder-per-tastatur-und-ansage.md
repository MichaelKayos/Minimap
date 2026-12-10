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

- [x] Cmd/Ctrl+Alt+Pfeil wechselt in alle vier Richtungen zum angrenzenden Feld, auch aus einem Terminal heraus; ohne Nachbarn nichts (Unit-Test „Nachbar in Richtung“, E2E aus einem Terminal)
- [x] Cmd/Ctrl+Alt+Pfeil aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her
- [x] Rollt der Hauptbereich, ist das neu aktive Feld nach dem Wechsel im Bild
- [x] AltGr-Zeichen (`\ [ ] { } @ | ~` auf deutscher Tastatur) kommen unter Windows weiter im Terminal an (Unit-Test in `terminal-keys`)
- [x] Cmd/Ctrl+Shift+W schließt das aktive Feld mit Rückfrage bei ungespeicherten Änderungen; Cmd/Ctrl+W schließt weiter das Fenster
- [x] Esc schließt in keinem Fall ein Feld; in Datei oder Leseansicht führt es ohne Rückfrage zurück zum Raster, und die Anordnung bleibt; im Terminal geht es an claude (E2E mit `npm run test:e2e`)
- [x] Der Wechsel des aktiven Feldes wird angesagt, mit Nummer, Zahl der Felder, Titel und Status als Wort
- [x] Alle Kürzel stehen im Menü „Gehe zu“ und in Abschnitt 10 der Spezifikation Session-App
- [ ] Von Hand auf dem Mac: Cmd+Alt+Pfeil, Cmd+Shift+D/U/W/M und die Bedienung am Bildschirm, Ergebnis unter Comments
- [ ] Von Hand unter Windows: Ctrl+Alt+Pfeil löst keine Drehung des Bildschirms aus und erreicht die App; sonst Befund unter Comments und Frage an den Nutzer nach einem Ersatz
- [x] `npm run check` grün

## Comments

Umsetzung (app-rahmen/41):

- Kürzel: `closePane` (Cmd/Ctrl+Shift+W) und `paneLeft/Right/Up/Down` (Cmd+Alt+Pfeil, Windows und Linux Ctrl+Alt+Pfeil) in `shared/menu-keys.ts`, `go-closePane` und `go-pane…` im Register (`shared/app-menu-commands.ts`), im Vertrag `shared/contract/go.ts`, im Menü „Gehe zu“ (`main/menu/menu-template.ts`) und in `i18n` (de, en). Strg+Umschalt+W geht damit auch aus dem Terminal an das Menü.
- Terminal: `terminal-keys.ts` gibt Strg+Alt+Pfeil (ohne Umschalt, ohne Cmd) als `menu` zurück, noch vor der Prüfung auf AltGr (Chromium meldet Strg+Alt unter Windows auch als AltGr). AltGr-Zeichen (`\ [ ] { } @ | ~`) bleiben beim Terminal (Unit-Test). Unter macOS gibt es keinen Handler; Cmd+Alt+Pfeil bleibt wie die übrigen Cmd-Kürzel beim Menü.
- Wechsel: `planGo` (`shell/go-commands.ts`) kennt `close` und `{ focus: Edge }` als `PaneAction`; `stores/view.ts` hat `activateNeighbour(edge)` (nutzt `neighbour` aus `layout.ts`). Ein Feldwechsel hebt das Vergrößern auf, weil `apply()` es bei wechselndem aktivem Feld beendet; es gibt dafür keinen eigenen Zweig. Das Schließen geht über `terminals.closePane`, also wie ✕ mit Rückfrage.
- Rollen: Das Ins-Bild-Rollen des aktiven Feldes steht seit 38 in `LayoutArea.vue` (`scrollIntoView`); ein E2E-Fall prüft es mit fünf zusätzlichen Feldern.
- Esc: `FilePreview.vue` und `ReadingView.vue` führen jetzt immer zurück (nach dem Aufheben des Vergrößerns), auch in geteilter Ansicht; Esc schließt nie ein Feld. `ReadingView` hat dadurch weder `split` noch das Ereignis `close`. Das ✕ und der Knopf „Schließen“ in der Canvas-Meldung „Datei gelöscht“ schließen das Feld weiter (`leaveKind` in `preview/escape.ts`). Im Terminal bleibt Esc bei claude.
- Ansage: `shell/pane-announcement.ts` (rein: `paneFacts`, `paneAnnouncement`), angeschlossen über einen Watch auf `activePane` in `LayoutArea.vue` und den vorhandenen Ansager. Text: „Feld 2 von 4: Titel, Status“ (en: „Pane 2 of 4: …“); bei einer Datei der Name ohne Statuswort, bei einem leeren Feld „Leeres Feld“, bei einer Session ohne Status nur der Titel. Gezählt wird in der Reihenfolge von `panes` (Lesereihenfolge). Es sagt nichts an bei nur einem Feld, ohne Vorgänger (die Anordnung ist gerade aufgegangen oder kommt hinter dem Raster zurück) oder wenn das Feld gleich bleibt. Ein Vergrößern oder Wiederherstellen wird nicht angesagt (das Ticket verlangt es nicht).
- Hervorhebung und Bewegung: unverändert aus 38 (Rahmen am aktiven Feld, hervorgehobene Kopfzeile, Statuswort); die Felder haben keine Übergänge, also gibt es auch bei reduzierter Bewegung keine Animation. Teiler: Jeder Teiler des Baums ist ein `SplitDivider` mit `tabindex="0"`, Pfeilen ±3 % und Pos1/Ende (`divider-keys.ts`); ein E2E-Fall prüft zwei Teiler bei drei Feldern.
- Dokumentation: Kürzel in Abschnitt 10 der Spezifikation Session-App und in `docs/user-flows.md` nachgetragen; dort stand für Esc noch „Hälfte schließen“.
- Geprüft: `npm run check` grün; `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neue Befunde (Exit 0). E2E (Stufe fake, nur Windows): „app-rahmen/41“ 10 Fälle grün (9 in `14-…`, 1 in `15-tastatur` mit echten Tasten Strg+Alt+Pfeil und Strg+Umschalt+W aus einem Terminal ohne Eingabe bei der PTY; dazu der Fall mit dem Status als Wort); Regression „app-rahmen/38“, „40“, „42“, „43“, „Mit der Tastatur“, „Datei bearbeiten“ grün. Gruppe „Esc“: Der Fall „sucht Sessions …“ in `22-session-baum` schlägt in dieser Gruppe fehl, auch ohne diese Änderung (Stand `HEAD~1`, gleiche Gruppe), und läuft allein grün: Er hängt von der Reihenfolge nach `18-datei-suchen` ab und gehört nicht zu diesem Ticket.
- Nicht geprüft: macOS (weder von Hand noch automatisch; unter macOS erreichen synthetische Tasten das Menü nicht). `Cmd+Alt+Pfeil` an einem fokussierten Terminal unter macOS hängt davon ab, dass das Menü die Taste vor xterm bekommt wie bei den übrigen Cmd-Kürzeln. Die Fälle laufen gegen das nachgebaute `attach` (der Hintergrund-Session fehlt die kurze ID, im Log „Keine kurze ID“; die Fälle prüfen es nicht).
- Offen, von Hand (die zwei Kriterien „Von Hand“ bleiben ungehakt, die Stufe bleibt): Cmd+Alt+Pfeil, Cmd+Shift+D/U/W/M und die Bedienung am Bildschirm auf dem Mac; unter Windows Ctrl+Alt+Pfeil. Zu prüfen ist dort: (a) Ctrl+Alt+Pfeil löst keine Drehung des Bildschirms aus (manche Intel-Grafiktreiber belegen es) und erreicht die App; (b) es wechselt in allen vier Richtungen das Feld, auch bei fokussiertem Terminal, und es geht nichts an claude; (c) AltGr-Zeichen (`\ [ ] { } @ | ~`) kommen im Terminal an; (d) Ctrl+Shift+W schließt das Feld, Ctrl+W das Fenster; (e) die Ansage wird von einem Bildschirmleser gesprochen. Dreht der Treiber den Bildschirm, ist das ein Befund hier und eine Frage an den Nutzer nach einem Ersatz.
- Einstiegsbudget `scripts/quality/entry-budget.json`: nicht geändert.
- 2026-12-10: Der E2E-Fall zu Ungespeichertem in `14-datei-neben-vollbild` prüfte „ungespeichert ·“, das unter 390 px Feldbreite gewollt fehlt, und scheiterte darum im CI-Fenster (1024 × 684). Er prüft jetzt das `*` am Namen; Ursache und Prüfung in app-rahmen/43 unter „Comments“.
