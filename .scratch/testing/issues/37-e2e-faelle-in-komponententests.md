---
stage: verify
---

# 37: Reine Oberflächenfälle aus der E2E in Komponententests

**Früher:** `technik/200`

**What to build:** Fälle der ersten E2E-Stufe, die nur Darstellung oder Zustände der Oberfläche prüfen, laufen als Komponenten- oder Store-Test unter `tests/unit/`. E2E behält je Weg einen Durchstich.

**Type:** task

**Status:** ready-for-agent

## Kontext

Messung und Kandidaten: [e2e-messung.md](../research/e2e-messung.md). Kandidaten nach Laufzeit: `14e-felder-per-tastatur` (10 Fälle, 13 s), `14b-felder-teilen-und-vergroessern` (9 Fälle, 15 s), der Menüteil von `22b-session-baum-menue`, der Zählerfilter von `05c-raster-zwanzig-kacheln`.

## Abnahmekriterien

- [x] Je Kandidat entschieden: verschieben, kürzen oder bleiben, mit Grund.
- [x] Verschobene Fälle prüfen dasselbe im Komponententest und sind in der E2E entfernt.
- [x] Laufzeit der ersten Stufe vorher und nachher gemessen (`scripts/measure/e2e-timings.mjs`).

## Comments

### 2026-12-14: Umsetzung

Neue Komponententests: `tests/unit/renderer/src/components/frame/LayoutArea.test.ts` (9 Fälle: echte `LayoutArea`, `LayoutPane`, `SplitDivider`, `MaximizeButton`, `PaneCloseButton` und View-Store, gesteuert über `useGoCommands` wie Menü und Kürzel; Vorschau und Leseansicht als Stub) und `tests/unit/renderer/src/components/preview/FilePreview.maximized.test.ts` (1 Fall: Esc im vergrößerten Feld mit echtem Store). `src/` unverändert.

Entscheidungen je Fall:

`14e-felder-per-tastatur` (10 → 4 Fälle)
- „Nachbarfeld in jede Richtung … mit Ansage“: **gekürzt**, bleibt als Durchstich über das Menü des Hauptprozesses (`goTo`) mit echter Geometrie und Live-Bereich; dazu am Ende „Feld schließen“ per Kürzel. Der Teil „ohne Nachbarn nichts, keine neue Ansage“ (mit `pause`) steht in `LayoutArea.test.ts`.
- „die Ansage einer Session nennt ihren Status als Wort“: **verschoben** nach `LayoutArea.test.ts` (Ansage „Feld 1 von 2: Review, braucht dich“); die Wörter selbst prüft `pane-announcement.test.ts`.
- „aus einem vergrößerten Feld stellt das Kürzel die Anordnung wieder her und wechselt“: **verschoben** (`LayoutArea.test.ts`: kein Feld verdeckt, Knopf wieder „Vergrößern“; Logik in `view.neighbour.test.ts`).
- „das neu aktive Feld wird ins Bild gerollt“: **bleibt**, braucht echtes Layout und Rollen.
- „Schließen: das Kürzel schließt das aktive Feld wie ✕, mit einem Feld tut es nichts“: **verschoben** (`LayoutArea.test.ts`); ein Schließen über das echte Menü steht im gekürzten ersten Fall.
- „Schließen fragt bei ungespeicherten Änderungen der Datei“: **verschoben** (`LayoutArea.test.ts`: `go-closePane` mit Wächter fragt, „Abbrechen“ lässt beide Felder; dazu `view.navigate.test.ts` und das `*` in `FilePreview.test.ts`).
- „sperrt ein Dateifeld im Menü und entsperrt es mit dem Schloss“: **bleibt**, das ⋯-Menü der Datei ist ein natives Menü über den Hauptprozess; das In-Page-Menü prüft `EmptyPane.test.ts`.
- „Esc schließt nie ein Feld: … zurück ins Raster, die Anordnung bleibt“ und „Esc in einem vergrößerten Feld stellt nur die Anordnung wieder her“: **zusammengelegt** zu einem Durchstich (vergrößern, Esc stellt her, zweites Esc ins Raster, „Workspace“ bringt beide Felder zurück): echtes Tastenrouting über Fenster und Ansichten. Der Zweig `restore()` zusätzlich in `FilePreview.maximized.test.ts`.
- „jeder Teiler ist ein Schieberegler mit Fokus und Tasten“: **verschoben**; Tasten, Werte und Grenzen prüft schon `SplitDivider.test.ts`, zwei Teiler mit `tabindex="0"` bei drei Feldern `LayoutArea.test.ts`.

`14b-felder-teilen-und-vergroessern` (9 → 6 Fälle, Kernmenge)
- „teilt in zwei Richtungen zu drei Feldern; ✕ gibt den Platz an den Nachbarn“: **bleibt** (Durchstich Teilen und Schließen, natives Menü, Geometrie).
- „ein leeres Feld bietet …; Abbrechen lässt es leer“: **bleibt**, die Dateisuche liefert die Datei über den Hauptprozess ins Feld.
- „bis 13 Felder: Mindestgröße, rollt, neues Feld zu sehen“: **bleibt** (Layout).
- „am äußeren Rand“: **bleibt** (Ziehen und Ablegen).
- „mit einem Feld gibt es keinen Knopf, und das Kürzel tut nichts“: **verschoben** (`LayoutArea.test.ts`).
- „Kürzel und Knopf vergrößern … samt Teilerlage“: **bleibt** als Durchstich Vergrößern (Kernmenge, echte Geometrie); verdeckte Felder, Teiler und Beschriftung zusätzlich in `LayoutArea.test.ts`.
- „Esc in einer Datei stellt die Anordnung wieder her“: **verschoben** (`FilePreview.maximized.test.ts`); in der E2E bleibt der zusammengelegte Esc-Fall in 14e.
- „das Terminal im vergrößerten Feld passt seine Größe an“: **bleibt** (xterm, PTY).
- „Teilen hebt das Vergrößern auf“: **verschoben** (`LayoutArea.test.ts`; Store in `view.test.ts`).

`05c-raster-zwanzig-kacheln`, „filtert das Raster über die Zähler, mit der Tastatur, ohne Terminals zu verlieren“: **gekürzt**. Es bleiben Enter und Leertaste am Zähler (native Tastenwirkung des Knopfs, in happy-dom nicht prüfbar), das Terminal der ausgeblendeten Kachel (xterm) und die gleichen Kachelgrößen nach dem Sortieren (Layout). „Alle zeigen“, Esc im Raster und der Fokus danach stehen schon in `EnvironmentView.test.ts` und sind aus der E2E entfernt. Der Fall verbringt die meiste Zeit mit dem Aufbau des Terminals; die Ersparnis ist klein.

`22b-session-baum-menue` nicht angefasst (nicht Teil dieses Auftrags); deshalb ist das erste Kriterium noch offen.

Laufzeit der drei Dateien, je ein Lauf mit `MINIMAP_E2E_FOCUS_EMULATION=1 node tests/e2e/run.mjs --files=…`, ausgewertet mit `node scripts/measure/e2e-timings.mjs`; gemessen unter Last, weil andere Agenten gleichzeitig im Checkout arbeiteten und E2E liefen ließen:

| Datei | vorher | nachher |
| --- | --- | --- |
| `05c-raster-zwanzig-kacheln` | 35,3 s (5 Fälle) | 33,6 s (5 Fälle) |
| `14b-felder-teilen-und-vergroessern` | 16,5 s (9 Fälle) | 14,6 s (6 Fälle) |
| `14e-felder-per-tastatur` | 12,6 s (10 Fälle) | 6,4 s (4 Fälle) |
| zusammen | 64,4 s | 54,6 s |

Befehle und Ergebnisse:
- E2E vorher (`run-SNmxv6`): 23 bestanden, 1 übersprungen (Linux-Fall). Nachher (`run-IGbFxO`): 14 bestanden, 1 übersprungen.
- `npx vitest run --project dom tests/unit/renderer/src/components/frame/LayoutArea.test.ts tests/unit/renderer/src/components/preview/FilePreview.maximized.test.ts`: 2 Dateien, 10 Fälle bestanden.
- `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json`: ohne Fehler.
- `npm run format`: ohne Änderung an fremden Dateien.
- `npm run check:fast`: Exit 0, „Test Files 6 passed (6)“, „Tests 75 passed (75)“.
- `npm run check` nicht gelaufen (Auftrag: nur schnelle Prüfungen, andere Agenten im selben Checkout); vor dem Schließen noch nötig.

**2026-12-14, Nachtrag (Orchestrator):** Menüteil von `22b-session-baum-menue` bleibt in der E2E. Er ist schon ein Durchgang je Weg (Rechtsklick und Umschalt+F10 bis Esc mit Fokus zurück; „Ticket öffnen“ bis ins Board, das über den Hauptprozess liest); die Einträge je Zeilenart prüfen schon `SessionTree.*.test.ts`. Ein weiteres Verschieben spart dort kaum Zeit.

**2026-12-14, Prüfung (Orchestrator):** `npm run check` grün (873 Testdateien, 9631 Tests bestanden, 36 übersprungen), `npm run quality:change` ohne neuen Befund (Commit 3fb219f3f).
