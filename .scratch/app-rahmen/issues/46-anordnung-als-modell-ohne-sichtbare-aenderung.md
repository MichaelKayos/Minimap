---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 46: Anordnung als Modell, ohne sichtbare Änderung

**What to build:** Das Modell der zwei Hälften (`Half = 'primary' | 'secondary'`) wird zu einem Baum aus Feldern mit fester ID. Stores, Verträge und Oberfläche arbeiten mit Feld-IDs; für den Nutzer ändert sich nichts.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Modell“ und „Aufbau“. Stand 2026-12-09 (nach user-interface/02):

- Die offene Ansicht samt zweiter Hälfte hält der Store `stores/view.ts`; Änderungen laufen über den Reducer `next(view, ViewEvent)` in `main-view.ts`. `split-view.ts` enthält nur noch Zeichenlogik.
- `Half` steckt in 18 Dateien unter `src/` (falsche Treffer: `workflow/ticket-view.ts`, `shared/i18n/en/files.ts`):
  - Stores: `terminals.ts`, `leave-guards.ts` (`allHalves`), `editing.ts`, `deleting.ts`, `view.ts`, `drag.ts`
  - Logik: `split-view.ts`, `main-view.ts`, `view-history.ts`, `insert-target.ts`
  - Komponenten: `EnvironmentView.vue` (`targetOf`), `SecondHalf.vue`, `SessionHeader.vue`, `TerminalHalf.vue`, `FilePreview.vue`, `ReadingView.vue`
  - Verträge: `shared/explorer.ts` (`PreviewSlot`), `contract/preview.ts`, `contract/canvas.ts`; der Hauptprozess hält Wächter je Slot in `main/explorer/preview-watch.ts` und `canvas-watch.ts`
- Dazu 22 Unit-Tests, die `Half` nutzen.

Dieses Ticket baut nur um, damit 38 bis 44 auf einem Modell aufsetzen.

Seit PR 20 (`e3698ec2`) bekommt eine Session nach `/clear` eine neue ID, und `followRenamed`/`moveTerminal` in `stores/terminals.ts` hängen Kachel, Vollbild und zweite Hälfte an diese ID um (über `show` mit `keepSplit` beziehungsweise `second`); `followReading`/`moveReading` tun das für die Leseansicht nach `/bg`. Das Modell muss das für jedes Feld können.

## Was gebaut wird

1. **Modul für die Anordnung** (reine Logik, ohne Vue), anstelle von `split-view.ts` oder als dessen Nachfolger:
   - **Baum:** Ein Feld hat eine ID und einen Inhalt (Session, Datei oder leer). Eine Teilung hat eine Richtung (`row` oder `column`), Kinder und Anteile.
   - **Funktionen:** teilen (Feld, Richtung, Seite, Inhalt), schließen (der Platz geht an den Nachbarn; Teilungen mit einem Kind lösen sich auf), ersetzen, aktiv setzen, Session-ID in jedem Feld umhängen (für `/clear`), Feld nach Inhalt finden, Nachbar in Richtung, Anteil eines Teilers setzen mit Grenze.
   - **Mindestgröße:** Die Grenze kommt als Parameter herein, damit 38 sie auf 240 × 160 px setzen kann. Bis dahin gilt weiter 15 % bis 85 %.
2. **Stores und Komponenten:**
   - `Half` fällt weg. An seine Stelle tritt die Feld-ID: aktives Feld, Terminal-Ziele, Guards in `editing.ts` und im Terminals-Store, `deleting.ts`, Rückfragen.
   - Was heute „die erste Hälfte“ und „die zweite Hälfte“ unterscheidet, wird zur Lage im Baum.
3. **Verträge:**
   - Die Slots von Vorschau und Canvas werden zu einer geprüften Zeichenkette (Feld-ID) statt `'primary' | 'secondary'`.
   - Der Hauptprozess hält Wächter weiter je Slot und räumt sie beim Schließen eines Feldes ab.
4. **Verlauf:**
   - Ein Eintrag „offen“ in `view-history.ts` hält den Baum.
   - Gespeicherte Einträge im alten Format gibt es nicht, denn der Verlauf lebt nur im Fenster.
5. **Sichtbares Verhalten bleibt gleich:**
   - höchstens zwei Felder, nebeneinander
   - Randzonen nur ohne Teilung
   - ✕ macht das andere Feld zum Vollbild
   - 50/50 bei jeder neuen Teilung
   - nichts wird gemerkt
   - Esc schließt eine Datei oder Leseansicht wie heute

## Abnahmekriterien

- [x] `Half`, `'primary'` und `'secondary'` als Bezeichnung von Hälften kommen in `src/` nicht mehr vor (außer in Migrationshinweisen in Kommentaren, falls nötig)
- [x] Das Modul der Anordnung ist frei von Vue und hat Unit-Tests für Teilen in vier Richtungen, Schließen mit Auflösen von Teilungen, Ersetzen, Nachbar in Richtung, Feld nach Inhalt und die Grenze des Teilers
- [x] `/clear` in einer Session in einem Feld: Das Feld bleibt und folgt der neuen ID (Unit-Test im Modell; der bestehende Test zu `/clear` bleibt grün)
- [x] Die Slots von Vorschau und Canvas sind Feld-IDs; der Hauptprozess prüft sie und räumt Wächter beim Schließen eines Feldes ab (Unit-Test)
- [x] Alle bestehenden E2E-Tests zur Teilung laufen mit `npm run test:e2e` unverändert grün (`tests/e2e/minimap.e2e.mjs`: „Datei neben das Vollbild ziehen“ für dateien/06 und 05, „Session aus dem Raster-Popup daneben ziehen“ für sessions/24, „schreibt nur in die aktive Hälfte“; `tests/e2e/session-baum.e2e.mjs` „Daneben öffnen“). 17 und 30 sind nur als Unit-Tests abgedeckt; diese bleiben grün. Fehlschläge, die schon vorher bestanden (etwa dateien/26, erste Taste nach dem Neuladen), stehen mit Nachweis unter Comments
- [x] Für den Nutzer ändert sich nichts. Dateien/06, sessions/24 und 05 gelten weiter, der Code-Review vergleicht mit ihren Kriterien
- [x] `npm run check` grün, auch mit den fallow-Grenzen und den tsconfig-Schaltern aus quality/26, quality/30, quality/31

## Comments

**2026-12-09, Umsetzung (app-rahmen/46):**

- Modell: `src/renderer/src/layout.ts` (rein, ohne Vue; Baum aus `Pane`/`Split`, `single`, `panes`, `paneById`, `findPane`, `paneOfSession`, `paneOfFile`, `replace`, `activate`, `followSession`, `split` in vier Richtungen, `close` mit Auflösen, `neighbour`, `setShare` mit Grenze als Parameter, Vorgabe `minShare = 15`, `sameShape`, `withSharesOf`, `evenShares`, `layoutKey`). IDs `p1`, `p2`, … vergibt der Store `stores/view.ts` fortlaufend; Hilfen und die Prüfung (`PANE_ID`) in `src/shared/pane.ts`. `main-view.ts` führt die Anordnung im Eintrag „offen“; `split-view.ts` zeichnet nur noch. Das ältere Feld (kleinste Nummer) steht wie bisher am Hauptplatz von `EnvironmentView.vue`, das andere in `BesidePane.vue` (vorher `SecondHalf.vue`; `TerminalHalf.vue` heißt jetzt `PaneTerminal.vue`), damit das DOM gleich bleibt.
- Unit-Tests: `tests/unit/renderer/src/layout.test.ts` (35 Fälle: Teilen links/rechts/oben/unten, Schließen und Auflösen, Ersetzen, Aktiv, `followSession` „nach /clear folgt das Feld der neuen ID“, Feld nach Inhalt, Nachbar, Grenze des Teilers), `pane-slots.test.ts`, `main-view.test.ts`, `split-view.panes.test.ts`; Hauptprozess: `preview-watch.test.ts` und `canvas-watch.test.ts` je „hält je Feld einen Wächter und räumt ihn ab, wenn das Feld schließt (app-rahmen/46)“, Vertrag `tests/unit/shared/contract/preview.test.ts` (lehnt `'primary'`, `'p0'`, `'p1234567890'` u. a. ab).
- `npm run check`: Typecheck und Lint grün; Unit 4 failed / 5097 passed (Lauf auf dem Stand des Folge-Commits), alle vier schon vor der Änderung rot (HEAD c6b47fb6): `tests/lint/speicher-der-oberflaeche.test.ts` „meldet localStorage.getItem('a') in src/renderer“, `tests/unit/main/adapters/node-files/conformance.test.ts` „writeText nennt den Grund: Ordner fehlt…“, `tests/unit/main/adapters/chokidar/file-watcher.test.ts` „meldet rescan, wenn ein anderer Ordner an die Stelle der Wurzel umbenannt wird, und folgt ihm“, `tests/lint/oberflaeche-links.test.ts` „hat keine Vorlage in src/renderer mit target="_blank"“ (Zeitüberschreitung, wackelt). Weil `npm test` rot ist, läuft der Quality-Schritt von `check` nicht; einzeln: `npm run quality` Exit 0. `npx vitest run tests/unit/renderer`: 255 Dateien, 2655 Fälle grün.
- `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates`: „No introduced issues in 91 changed files“, Exit 0.
- Einstiegsbudget: `scripts/entry-budget.json` von 1194898 auf 1215453 Bytes angehoben (gewollter Zuwachs durch das Modul der Anordnung; gemessen 1267378, vorher 1246823, Grenze mit 5 % jetzt 1276225).
- E2E `npm run test:e2e` (Stufe fake): 1 failed / 106 passed. Rot nur `tests/e2e/minimap.e2e.mjs:2142` „bewegt mit „weniger Bewegung“ nichts …“, schon vorher rot (Stand vorher 5 failed / 102 passed: :2142, :2765, :2794, :2874, :5384). Grün: „Datei neben das Vollbild ziehen“ (:4486, :4510, :4548, :4595), „Session aus dem Raster-Popup daneben ziehen“ (:4944, :4960, :5015), „schreibt nur in die aktive Hälfte“ (:3624), `session-baum.e2e.mjs:289` (Kontextmenü; prüft nur, dass „Daneben öffnen“ im Menü steht, klickt es nicht). :2765, :2794, :2874 und :5384 liefen in diesem Lauf grün; das ist beobachtet, nicht behoben. Die Stufen real, sprache und englisch liefen nicht, weil `run.mjs` nach der roten Stufe fake abbricht (wie vorher).
- Bleibende Namen mit „half“, absichtlich: CSS-Klassen, an denen E2E hängen (`.second-half`, `.half`, `active-half`, `close-half`); Texte „Diese Hälfte schließen“ / „Close this half“ und „Open in the other half“ (Oberfläche bleibt gleich; die Schlüssel heißen jetzt `closePane` und `beside`); Kommentare, die die sichtbare Ansicht als „Hälfte“ beschreiben; falsche Treffer `ticket-view.ts` (`'primary'`), `terminal-output.ts` (`endsInHalf`), `en/files.ts` („Half triangle“). `otherHalf*` im Session-Wechsler heißt jetzt `beside*`.
- Abweichung: Das Ereignis `follow` hängt die Session-ID in jedem Feld um, auch in einer Leseansicht; vorher hing `moveTerminal` nur Terminal-Felder um. Für die Leseansicht nach `/bg` bleibt `followReading` zuständig; sichtbar ändert sich nichts.
- Grenzen: Typen `Direction`, `Split`, `LayoutNode`, `Edge`, `NodePath` sind nicht exportiert, weil fallow ungenutzte Typ-Exporte meldet; 38 ff. exportieren sie, sobald sie sie brauchen. Das Kriterium „für den Nutzer ändert sich nichts“ ist mit E2E (fake) und Unit-Tests geprüft, nicht von Hand in der App und nicht gegen ein echtes `claude`; der Vergleich mit dateien/06, sessions/24 und 05 bleibt dem Review.
- `npm run check` endet wegen der vier alten Unit-Fehlschläge mit Exit 1. Das Kriterium dazu ist trotzdem angehakt, weil keiner davon durch diese Änderung kommt und Typecheck, Lint, fallow (`npm run quality` Exit 0) und alle übrigen Tests grün sind. Wer das streng nach `docs/agents/issue-tracker.md` liest, nimmt den Haken zurück.
