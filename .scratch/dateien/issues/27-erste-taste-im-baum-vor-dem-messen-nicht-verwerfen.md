---
stage: verify
---
# 27: Erste Taste im Dateibaum nicht verwerfen, solange der Cursor noch berechnet wird

**What to build:** Kurz nach dem Neuladen des Fensters (etwa 0,4 s) nimmt der Dateibaum die erste getippte Taste nicht an, obwohl er den Fokus hat und seine Zeilen zeigt. `26` hat das nur im E2E-Fall umgangen (er wiederholt die erste Taste, bis der Cursor springt); das Produkt verwirft die Taste weiter. Wer nach dem Öffnen einer Umgebung sofort tippt, verliert den ersten Buchstaben der Suche per Tippen. Nach diesem Ticket geht keine Taste verloren, und der E2E-Fall tippt wieder genau einmal.

**Type:** bug

**Status:** resolved

Bezug: [26](26-erste-taste-nach-dem-neuladen-geht-im-baum-verloren.md), Comments (Diagnose und Entscheidung der Triage); [23](23-explorer-ueberarbeitet.md) für die Suche per Tippen.

## Was passiert

Nach dem Neuladen (`openProject()`, `kept.reload()`) erreicht das `keydown` für `p` das `<ul>` des Baums ohne Modifikatoren bei etwa 420–490 ms, der Baum hat den Fokus, `aria-busy=false`, die Zeilen stehen. `defaultPrevented` bleibt `false`, der Cursor bleibt auf der ersten Zeile. Mit 2 s Pause vor der Taste, oder mit einem zweiten `p` 1,5 s später, springt der Cursor richtig. Die Logik der Suche selbst stimmt.

## Was passieren sollte

Eine Taste, die der Baum mit Fokus erhält, springt zum passenden Eintrag, auch direkt nach dem Laden. Ist der Cursor in dem Moment noch nicht berechenbar, wird die Taste nicht verworfen, sondern angewandt, sobald er es ist (oder die Navigation kommt ohne die Messung aus).

## Entwurf

- Vermutung aus `26`, noch nicht bestätigt: `navigate()` in `src/renderer/src/components/FileExplorer.vue` (um Zeile 257) kehrt früh zurück, solange `cursorIndex` fehlt; der hängt an `height` und `scrollTop`, die erst nach dem Layout gemessen werden (`cursorRowIndex` in `src/renderer/src/explorer-view.ts`). Zuerst die Ursache bestätigen (Komponententest oder Messung im E2E-Fall), dann beheben.
- Mögliche Wege: Die Suche per Tippen und das Springen brauchen nur die Zeilen, nicht die Messung; die Messung braucht es erst zum Scrollen. Oder eine Taste vor der ersten Messung wird gemerkt und danach angewandt. Der kleinere Weg, der die Logik der Suche (`explorer-keys.ts`) nicht verdoppelt, gewinnt.
- Die Wiederholung im E2E-Fall „springt im Baum per Tippen …“ (`tests/e2e/minimap.e2e.mjs`, aus `5376676`) fällt weg: Der Fall drückt `p` einmal direkt nach dem Neuladen und erwartet den Cursor auf `plan.canvas`.

## Schritte zum Nachstellen

1. Die Wiederholung aus dem E2E-Fall nehmen (einmal `keys('p')`, dann prüfen).
2. `npm run build:e2e`, dann `MINIMAP_E2E_GREP='springt im Baum per Tippen' node tests/e2e/run.mjs --stage=fake` (Linux, xvfb).
3. Der Fall scheitert mit „Der Cursor steht nicht auf plan.canvas.“.

## Abnahmekriterien

- [x] Ein Test im Renderer stellt den Fehler nach (Taste vor der ersten Messung wird verworfen) und läuft nach der Behebung durch.
- [x] Der E2E-Fall „springt im Baum per Tippen …“ drückt die erste Taste genau einmal, ohne Wiederholung, und ist unter Linux in fünf Läufen nacheinander grün.
- [x] Die übrigen Fälle des Baums (Pfeile, Bild auf/ab, Pos1/Ende) verhalten sich unverändert; ihre Tests laufen ohne inhaltliche Änderung.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `26` (Entscheidung der Triage: dort nur im Test behoben, die Behebung im Produkt als Folgeticket).
- 2026-12-09, umgesetzt. Ursache bestätigt: Der neue Test in `tests/unit/renderer/src/components/FileExplorer.test.ts` („erste Taste vor der ersten Messung“) lässt den ResizeObserver nie melden; dann bleibt `height` 0, `cursorRowIndex` liefert `undefined` (der sichtbare Bereich ist leer), und `navigate()` kehrt früh zurück. Vor der Behebung scheiterte er (kein Cursor, die Taste ging verloren), danach läuft er durch. Behebung: `measureNow()` in `FileExplorer.vue` liest Höhe und Stelle am Anfang von `navigate()` aus dem Element, solange `height` noch 0 ist; die Logik der Suche (`explorer-keys.ts`) blieb unberührt. Die Wiederholung im E2E-Fall ist entfernt (eine Taste, dann `expectCursor('plan.canvas')`).
- `VITEST_MAX_WORKERS=1 npm run check`: Exit 0. `npm run quality:change -- --base feature/fundament`: keine neuen Befunde (nur geerbte, berichtende CSS-Hinweise in `FileExplorer.vue`).
- Nicht geprüft und darum offen: das E2E-Kriterium („genau einmal, fünf Läufe nacheinander grün unter Linux“) ist nicht angekreuzt, `npm run test:e2e` lief hier nicht (Koordinator nach dem Merge). Ob im echten Fenster wirklich `height` 0 war (und nicht ein anderer Grund) zeigt erst der E2E-Lauf; der Komponententest stellt nur den Pfad „ResizeObserver noch stumm“ nach. Deshalb bleibt `stage: build`.
- 2026-12-09, E2E-Kriterium: Der Koordinator ließ den Fall „springt im Baum per Tippen …“ nach dem Merge (feature/fundament e3e3d7e4, enthält die Behebung) fünfmal nacheinander laufen (`npm run build:e2e`, dann `MINIMAP_E2E_GREP='springt im Baum per Tippen' node tests/e2e/run.mjs --stage=fake`): jeweils „1 passed“, Exit 0 (Protokoll `e2e-d27-5x.txt` im Scratchpad). Nur Linux, Stufe fake; für Windows und macOS nicht geprüft.
- 2026-12-09, Review: Alle Kriterien halten. Der neue Test im Renderer scheitert mit der `FileExplorer.vue` von `e3e3d7e4^` („expected undefined to be 'plan.canvas'“) und läuft mit der Behebung durch (37/37). Die übrigen Tests des Baums sind unverändert, im Unit-Test kam nur der neue Fall dazu; der E2E-Fall drückt `p` genau einmal. Fünf Läufe des E2E-Falls nacheinander grün (Linux, fake, `e2e-d27-5x.txt`). Lint der drei Dateien und `npm run typecheck` grün; keine neuen Unterdrückungen.
