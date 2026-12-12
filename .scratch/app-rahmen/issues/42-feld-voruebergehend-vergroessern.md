---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 42: Feld vorübergehend vergrößern

**What to build:** Cmd/Ctrl+Shift+M oder ein Knopf in der Kopfzeile vergrößert das aktive Feld auf den ganzen Hauptbereich; derselbe Weg stellt die Anordnung wieder her.

**Type:** task

**Blocked by:** 38

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Vorübergehendes Vollbild“. Entscheidung 6 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

## Was gebaut wird

1. **Vergrößern:** Kürzel Cmd/Ctrl+Shift+M (Menü „Gehe zu“) und ein Knopf in der Kopfzeile jedes Feldes. Er erscheint nur, wenn es mehr als ein Feld gibt, und hat einen Namen, der den Zustand nennt („Vergrößern“ oder „Anordnung wiederherstellen“).
2. **Zurück:** dasselbe Kürzel, derselbe Knopf oder Esc in einer Datei oder Leseansicht.
3. **Andere Wege heben es auf:** Teilen und Schließen stellen zuerst die Anordnung wieder her. Für Verschieben (40) und den Wechsel zum Nachbarfeld (41) stehen die Kriterien in diesen Tickets.
4. **Nicht gemerkt:** Der Zustand kommt weder in `layouts.json` (43) noch in den Verlauf (44). Zurück zum Raster hebt ihn auf.
5. Die übrigen Felder bleiben, wie sie sind: Terminals bleiben angehängt, Dateien behalten ihre Änderungen.

## Abnahmekriterien

- [x] Kürzel und Knopf vergrößern das aktive Feld auf den ganzen Hauptbereich und stellen die Anordnung samt Teilerlage wieder her
- [x] Esc in Datei oder Leseansicht stellt die Anordnung wieder her; im Terminal geht Esc an claude
- [x] Teilen und Schließen heben das Vergrößern zuerst auf
- [x] Der Zustand wird nicht gemerkt und erzeugt keinen Eintrag im Verlauf
- [x] Mit nur einem Feld gibt es keinen Knopf, und das Kürzel tut nichts
- [x] Terminal im vergrößerten Feld passt seine Größe an, die anderen behalten ihre
- [x] E2E (`npm run test:e2e`): vergrößern, Esc in einer Datei, Anordnung wieder da
- [x] `npm run check` grün

## Comments

Umsetzung (app-rahmen/42):

- Zustand: `maximized` (PaneId) im View-Store (`stores/view.ts`), bewusst nicht in `View`: weder Verlauf (44) noch `layouts.json` (43). `toggleMaximized(pane?)` und `restore()` (gibt zurück, ob etwas vergrößert war). Aufgehoben wird es in `dispatch` bei jedem Ereignis außer show/replace/follow/activate, in `set` (Zurück/Vor) und in `apply`, sobald das aktive Feld nicht mehr das vergrößerte ist oder die Anordnung fehlt (Teilen, Schließen, Wechsel zum Nachbarn, Zurück zum Raster).
- Darstellung: `LayoutArea.vue` gibt dem vergrößerten Feld den sichtbaren Ausschnitt (Rollstand beim Vergrößern gemerkt, Hauptbereich dann `overflow: hidden`), die übrigen Felder behalten Lage und Größe, sind `visibility: hidden` und `inert` (Terminals bleiben angehängt, Dateien behalten ihre Änderungen); Teiler sind weg.
- Kürzel: `maximize` in `shared/menu-keys.ts` (Cmd/Ctrl+Shift+M), `go-maximize` im Register und im Menü „Gehe zu“, `pane-maximize` im ⋯-Menü (dort steht es auch unter 330 px, wo der Knopf der Kopfzeile entfällt). Strg+Umschalt+M geht damit auch im Terminal an das Menü, nicht an claude.
- Esc: `FilePreview.vue` und `ReadingView.vue` rufen vor dem Schließen `mainView.restore()`; im Terminal bleibt Esc bei claude.
- Abweichung: Der Knopf wechselt seinen Namen („Vergrößern“ / „Anordnung wiederherstellen“) laut Ticket und hat deshalb kein `aria-pressed` (ein wechselnder Name plus `aria-pressed` würde den Zustand doppelt ansagen). Das Statuswort der Kopfzeile bleibt unverändert; eine Ansage des Wechsels folgt mit 41.
- Einstiegsbudget: `eagerBytes` von 1239846 auf 1248111 (+8265 Bytes, gemessen gegen den Stand vor dem Ticket: 1297045 -> 1305310). Das Budget war schon vorher unter dem tatsächlichen Wert und nur durch die 5 % Toleranz gedeckt.
- Nicht geprüft: kein Test unter macOS; der E2E-Fall mit dem Terminal läuft gegen das nachgebaute `attach` (im Log erscheint dort „Keine kurze ID“ für die Hintergrund-Session, die Größenprüfung des Terminals gelingt trotzdem). Ein Wechsel der Bildschirmgröße während des Vergrößerns und das Ziehen von außen in den Hauptbereich (heben es über Teilen auf) wurden nicht eigens geprüft.
- `npm run quality:change`: keine neuen Befunde (der Zuwachs an Komplexität von `goTo` wurde in `goInPane` ausgelagert).
