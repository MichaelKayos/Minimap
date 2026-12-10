---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 30: Zurück und Vor in der Titelzeile

**What to build:** Zwei Knöpfe Zurück und Vor in der Titelzeile einer Umgebung wechseln zwischen den zuletzt gezeigten Ansichten des Fensters, wie in einem Browser.

**Type:** task

**Blocked by:** 28

**Status:** resolved

## Was gebaut wird

- Ein Verlauf der Ansichten je Fenster, als eigenes Modul mit reiner Logik (testbar ohne Oberfläche): Session-Raster, eine Session im Vollbild, geteilte Ansicht, Features/Board eines Features, Archiv, Beendete, Vorschau einer Datei. Heute stecken diese Zustände verteilt in `EnvironmentView.vue` (`list`, `workflow.view`, Terminals, Vorschau); der Verlauf merkt sie sich als Einträge und stellt sie wieder her.
- Zurück und Vor stehen in der Titelzeile rechts neben dem Knopf der Seitenleiste. Sie sind aus, wenn es nichts gibt. Ein neuer Wechsel verwirft das „Vor“.
- Einträge, die es nicht mehr gibt (Session gelöscht, Datei weg), werden übersprungen.
- „Zurück zu den Sessions“ (Ctrl+Shift+G) und der Zurück-Knopf über einer Session bleiben, wie sie sind, und zählen als Wechsel.
- Kürzel: Alt+← und Alt+→ (wie im Browser), sofern sie nicht mit dem Terminal kollidieren; das prüft die Umsetzung und hält es unter Comments fest. Dazu die Maustasten Zurück/Vor.

## Abnahmekriterien

- [x] Unit-Tests des Verlaufs: Wechsel, Zurück, Vor, Verwerfen von „Vor“, Überspringen verschwundener Einträge, Höchstzahl an Einträgen.
- [x] Zurück und Vor in der Titelzeile, aus, wenn es nichts gibt; Tooltip mit Kürzel.
- [x] Raster → Session → Board → Zurück → Zurück landet wieder im Raster; Vor wieder in der Session (E2E).
- [x] Maustasten Zurück/Vor wirken wie die Knöpfe.
- [x] Texte in `de` und `en`; `npm run check` grün.

## Comments

### 2026-12-08, Umsetzung (Agent)

Basis: `feature/28-eigener-fensterrahmen` (Fast-Forward in den Arbeitszweig, weil 28 dort liegt). `npm run check` grün (fallow nur berichtend).

**Aufbau:** `view-history.ts` (reine Logik: `push`, `go`, `canBack`/`canForward`, Höchstzahl 50, `viewOf` leitet die Ansicht aus dem Stand der Stores ab), `stores/view-history.ts` (Stand und Wechsel; die Titelzeile und die Umgebung treffen sich dort wie beim Knopf der Seitenleiste), `use-view-history.ts` (Anbindung in `EnvironmentView.vue`: ein Beobachter auf der abgeleiteten Ansicht, Wiederherstellen, Kürzel, Maustasten), `history-keys.ts` (Kürzel). In `TitleBar.vue` nur die zwei Knöpfe nach dem Knopf der Seitenleiste, in allen Breiten sichtbar.

**Entscheidungen:**
- Eine Ansicht ist Raster, Archiv, Beendete, Features, Board eines Features oder „offen“ (Session, Leseansicht oder Datei im Vollbild, auch geteilt mit zweiter Hälfte und aktiver Hälfte). Eine Session aus dem Board merkt sich das Board darunter (`via`), damit „◀“ nach dem Wiederherstellen dorthin führt wie vorher. Das ausgewählte Ticket im Board und die Teilerlage gehören nicht dazu.
- Die neue Session beim Start ist keine Ansicht; der letzte Eintrag bleibt.
- Aufgezeichnet wird mit einer Atempause (`setTimeout 0`), damit Zwischenschritte wie „erst Raster, dann Board“ (`openTicketFromTree`) keinen eigenen Eintrag bekommen. Beim Wiederherstellen wird nicht aufgezeichnet; kommt die Ansicht nicht zustande (etwa „Abbrechen“ bei einer Datei mit Änderungen), bleibt der Verlauf wie er war; endet sie woanders, zählt das als neue Ansicht.
- „Zurück zu den Sessions“ (Strg+Umschalt+G) und der Knopf über der Session ändern nur den Stand und zählen deshalb von selbst als Wechsel.
- Das Wiederherstellen geht immer erst über `terminals.back()` (fragt bei ungespeicherter Datei) und baut die Ansicht dann neu auf; ein Wechsel von Session zu Session läuft deshalb kurz über das Raster, ohne dass es in den Verlauf kommt.

**Kürzel (Prüfung wie verlangt):** xterm.js schickt für Alt+← und Alt+→ die Sequenzen der Wortsprünge der Eingabezeile; Claude Code nutzt sie in seinem Eingabefeld. Darum greift Alt+←/→ nicht, solange der Fokus im Terminal (`.xterm`) ist; dort gehen nur die Knöpfe und die Maustasten. Sonst gilt es im ganzen Fenster, nicht bei offenem modalem Dialog, AltGr und mit Strg/Umschalt. Unter macOS stattdessen Cmd+[ und Cmd+] (kollidiert dort nicht, überall). Die Tooltips nennen das Kürzel. Alt allein öffnet weiter das Menü: Alt+Pfeil bricht die Erkennung ab.

**Nicht erfüllt / nicht geprüft:**
- Kriterium „Raster → Session → Board → Zurück → Zurück … (E2E)“ ist offen: kein E2E geschrieben. Stattdessen deckt `EnvironmentView.history.test.ts` mit der echten Umgebung den Ablauf Raster → Datei → Features und Zurück, Zurück, Vor, Vor ab (mit Verwerfen von „Vor“). Eine Session mit echtem Terminal ist nur über die reine Logik und den Store getestet.
- Kriterium „Maustasten Zurück/Vor“ offen: im Test nur mit gesendeten `mouseup`-Ereignissen (Taste 3 und 4) geprüft, nicht mit echter Maus. Unter Windows kann Electron die Tasten zusätzlich als `app-command` melden; falls `mouseup` dort nicht ankommt, braucht es `win.on('app-command')` im Hauptprozess.
- Überspringen verschwundener Dateien: Sessions und Features werden geprüft (`resolves`), Dateien nicht, weil der Renderer keine billige Prüfung auf Existenz hat. Eine Datei, die weg ist, zeigt die Vorschau mit ihrem eigenen Hinweis. Der Verlauf selbst überspringt sie nur über die allgemeine Logik (getestet mit `resolves`).
- Echte Tasten im Terminal (Alt+← darf nicht eingreifen) nur über ein Ereignis auf `.xterm` getestet, nicht mit echtem `claude`.

2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht. Geschlossen.

### 2026-12-09, Hinweis aus app-rahmen/44

Der Eintrag „offen“ ist jetzt die ganze Anordnung: Baum der Felder mit Inhalten und aktivem Feld, ohne Anteile der Teiler, dazu `via` mit dem Epic (workflow-board/49). Einen neuen Eintrag gibt es beim Teilen, Schließen, Verschieben und Ersetzen; ein Wechsel nur des aktiven Feldes aktualisiert den aktuellen. Das Wiederherstellen geht nicht mehr über `terminals.back()`: Es baut die Anordnung direkt auf, Inhalte, die es nicht mehr gibt (auch Dateien), fallen weg, und gefragt wird nur, wenn eine Datei mit Änderungen ihr Feld verlässt. Siehe [44](44-zurueck-und-vor-mit-anordnungen.md).
