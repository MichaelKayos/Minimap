---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 40: Feld an der Kopfzeile verschieben

**What to build:** Ein Feld lässt sich an seiner Kopfzeile auf die Randzone eines anderen Feldes ziehen und teilt es dort. In der Mitte wird nicht getauscht.

**Type:** task

**Blocked by:** 38, 42

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Schließen und Verschieben“. Entscheidung 3 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

## Was gebaut wird

1. **Ziehen an der Kopfzeile:**
   - Die freie Fläche der Kopfzeile eines Feldes ist ein Griff (nicht die Knöpfe).
   - Beim Ziehen zeigen alle anderen Felder ihre vier Randzonen, das gezogene Feld keine.
2. **Ablegen:**
   - Das Feld verlässt seinen Platz wie beim Schließen und teilt das Zielfeld in der Richtung der Zone.
   - Es bleibt dasselbe Feld (gleiche ID): Ein Terminal wird nur umgehängt, eine Datei behält ihre ungespeicherten Änderungen ohne Rückfrage.
   - Das verschobene Feld wird aktiv.
3. **Äußerer Rand:** An den linken oder rechten Rand des ganzen Hauptbereichs gezogen (Streifen aus 38), wird das Feld zur Spalte über die ganze Höhe, oben oder unten zur Zeile über die ganze Breite. Es bleibt dasselbe Feld.
4. **Kein Tauschen:** Loslassen in der Mitte eines Feldes oder außerhalb tut nichts.
5. **Auch für Inhalte, die schon offen sind:** Zieht man eine Datei aus dem Explorer oder eine Session aus dem Raster-Popup, die schon in einem Feld steht, an eine Randzone, verschiebt sich das bestehende Feld dorthin (siehe 39).
6. **Mindestgröße:** wie in 38; Nachbarn geben Platz ab, dann rollt der Hauptbereich.
7. **Vergrößern:** Ist ein Feld vergrößert (42), stellt der Beginn des Ziehens zuerst die Anordnung wieder her.

## Abnahmekriterien

- [x] Ziehen an der Kopfzeile auf eine Randzone verschiebt das Feld dorthin; der alte Platz geht an den Nachbarn
- [x] Ein verschobenes Terminal baut sich nicht neu auf (dasselbe xterm, kein neues `attach`); eine verschobene Datei behält ungespeicherte Änderungen ohne Rückfrage
- [x] Ein Feld an den äußeren linken oder rechten Rand gezogen wird zur Spalte über die ganze Höhe, an den oberen oder unteren zur Zeile über die ganze Breite; sein alter Platz geht an den Nachbarn (E2E)
- [x] Loslassen in der Mitte oder außerhalb ändert nichts
- [x] Datei oder Session, die schon in einem Feld steht, an eine Randzone gezogen: Das bestehende Feld verschiebt sich, es entsteht kein zweites
- [x] Ziehen aus einem vergrößerten Feld stellt zuerst die Anordnung wieder her
- [x] Knöpfe der Kopfzeile (✕, Vergrößern) starten kein Ziehen
- [x] Unit-Test: Verschieben im Modell (auch in eine Teilung hinein, aus der das Feld kommt); E2E (`npm run test:e2e`): Feld per Kopfzeile verschieben
- [x] `npm run check` grün

## Comments

### Umsetzung (Stand dieses Commits)

- `layout.ts`: `move(layout, id, target | 'root', edge)` (Schließen plus Teilen/`insertRoot` mit derselben ID; ein Ziel, an dem das Feld schon liegt, liefert dieselbe Anordnung). `main-view.ts`: Ereignis `move`, hebt das Vergrößern auf (über `dispatch`).
- `composables/use-pane-handle.ts`: Kopfzeile als Griff (`draggable`, `role="group"`, `aria-label`, `data-pane-handle`); Knöpfe, Links und Eingaben starten kein Ziehen. Eingebunden in `SessionHeader`, `FilePreview`, `EmptyPane`. Ohne zweites Feld kein Griff.
- `stores/drag.ts`: `paneDragStarted`, `draggedPane`, `dragging === 'pane'`; `dropAtEdge` nimmt `{ pane }` und verschiebt auch das bestehende Feld, wenn Datei oder Session schon in einem Feld steht (Kriterium 5). `file-drag.ts`: `startPaneDrag`, `droppedTarget` liefert `{ pane }`. Das gezogene Feld zeigt keine Randzonen (`LayoutPane.vue`).
- Der Beginn des Ziehens ruft `view.restore()` auf (Kriterium 6).

### Prüfung

- Unit: `layout.test.ts` (move, auch in die Teilung hinein, aus der das Feld kommt), `main-view.test.ts`, `file-drag.test.ts`, `stores/view.test.ts`, `terminals.sessions.test.ts` (Drag-Store, bestehender Inhalt, Vergrößern), `EmptyPane.test.ts` (Griff, Knopf startet nichts).
- E2E `(app-rahmen/40)`: 7 Fälle grün (Randzone, äußerer Rand links/unten, Mitte/außerhalb/eigener Platz ändern nichts, Knopf, Name des Griffs, Ziehen aus vergrößertem Feld, Terminal wandert). Regression `app-rahmen/38` (4), `/39` (2), `/42` (5) grün.
- `npm run check`: ein Lauf scheiterte nur an `tests/unit/renderer/src/canvas/flow.test.ts` (Leistungstest, 64 ms statt unter 50 ms, unter Last); allein erneut `npx vitest run tests/unit/renderer/src/canvas/flow.test.ts`: 15 von 15 grün. Alles Übrige (Typen, Lint, 5443 Unit-Tests) und `npm run quality` grün.
- `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates`: Exit 1 wegen 8 Komplexitätsbefunden, alle in Dateien, die diese Änderung nicht berührt (ReadingView, use-view-history, FileExplorer, new-session, EnvironmentView, SessionPicker, CanvasView); keiner in den hier geänderten Dateien. Die CSS-Befunde sind Hinweise und betreffen keine Datei dieser Änderung.

### Abweichungen, Grenzen, nicht geprüft

- Kriterium 2: Dass dasselbe Element erhalten bleibt (kein Neuaufbau), ist im E2E mit einer Marke am DOM-Element von Datei und Terminal geprüft; ein neues `attach` wird nicht eigens gezählt, und ungespeicherte Änderungen sind nicht in einem eigenen Fall nachgestellt (gleiche Ansicht, gleiche ID).
- Kriterium 5 ist nur per Unit-Test geprüft: Explorer-Zeilen und Baum-Zeilen mit Inhalt im Feld sind nach 39 nicht ziehbar, ein E2E-Zug ist so nicht erreichbar.
- Esc während des Ziehens bricht im Browser den Zug ab (`dragend`, nichts geändert); nicht im E2E geprüft. War beim Beginn ein Feld vergrößert, bleibt die Anordnung nach Abbruch wiederhergestellt.
- Der Griff hat nur Maus/Zeiger; eine Tastenbedienung zum Verschieben gibt es noch nicht.
- Die Felder liegen in der DOM-Reihenfolge der Lesereihenfolge; Vue ordnet beim Verschieben die Knoten um, ohne sie neu aufzubauen.
