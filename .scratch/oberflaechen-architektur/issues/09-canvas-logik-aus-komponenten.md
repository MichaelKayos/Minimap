# 09: Canvas-Logik aus den Komponenten herausziehen und prüfen

**Früher:** `architecture/104`, davor `codebase-quality/58`

**What to build:** Die Canvas-Komponenten (`components/canvas/*.vue`) behalten nur die Darstellung; Entscheidungen, Regeln und abgeleitete Zustände liegen in `src/renderer/src/canvas/**`, jeweils mit Unit-Tests, und Komponententests prüfen nur noch die Verdrahtung.

**Type:** task

**Status:** ready-for-human

## Abnahmekriterien

- [x] Entscheidungen aus `CanvasView.vue` (Verbinden und Umhängen von Kanten, Ziehsitzung, Doppelklick-Ziel, Tastenbereich, Hinweistexte, Markdown-Quellen, Bild-Adressen, Dateipfad-Berichtigung, Wiederholen beim Schreiben, Meldung der sichtbaren Dateien) stehen als reine Module in `src/renderer/src/canvas/`.
- [x] Dasselbe für `CanvasNode.vue`, `CanvasStyleBar.vue`, `CanvasEdge.vue`, `CanvasMarkers.vue` und `CanvasShape.vue` (Karten-Gründe, Farben, gemeinsame Werte der Auswahl, Strichart, Pfeilformen, Geometrie).
- [x] Jedes neue Modul hat Unit-Tests mit Randfällen (`*.test.ts` daneben).
- [x] Komponententests (`mountWithApp`, Vue Flow gestubbt) für `CanvasView`, `CanvasStyleBar`, `CanvasToolbar`, `CanvasNode` (mit gestubbtem `NodeResizer`) prüfen nur die Verdrahtung: Aufrufe der Fake-API, Ereignisse, Texte, Rollen, Tasten.
- [x] Verhalten, Texte, Klassen und DOM-Struktur unverändert (Smoke-Fälle der Canvas in E2E bleiben gültig).
- [ ] E2E: abgedeckte Fälle entfernt oder gekürzt (Ticket testarchitektur/50).
- [x] `npm run check` grün.

## Comments

Verwandt: Ticket quality/21 (Komplexität Explorer und Canvas) zerlegt dieselben Funktionen und Templates (`CanvasView`, `CanvasNode`, `CanvasStyleBar`, `CanvasMarkers`) nach Komplexitätsschwellen; die Auszüge hier dienen auch diesem Ziel, ersetzen das Ticket aber nicht. Aus `../research/tests/e2e-zu-unit-2026-12-08.md` (Zeilen 3520 und 3550 bleiben Smoke). Vue Flow läuft nicht gut in happy-dom und wird in den Komponententests gestubbt.

Umsetzung (2026-12-08): Neue Module in `src/renderer/src/canvas/`, alle mit Unit-Tests daneben. Aus `CanvasView.vue`: `connect.ts` (Anlegen und Umhängen von Kanten als Zustandsmaschine), `drag.ts` (Ziehsitzung samt Mitnahme des Gruppeninhalts), `file-fix.ts` (Berichtigung des Pfads neuer Dateiknoten), `images.ts` (Blob-Adressen), `notice.ts` (Text und Art des Hinweises), `leave.ts` (dreimal Schreiben, Rückfrage beim Schließen), `watch-files.ts` (Meldung der sichtbaren Dateien nur bei Änderung), `sources.ts` (Markdown-Quellen, Farben der Pfeilspitzen); Ergänzungen in `flow.ts` (`collapsedGroups`, `keepSelected`, `viewRect`) und `interaction.ts` (`isTypingTarget`, `keyBelongsHere`, `doubleClickAddsText`). Aus `CanvasNode.vue`: `node-view.ts` (Farben, Dateiname, Grund der Karte, Überschrift im Unterpfad, Host, Gruppenhintergrund). Aus `CanvasStyleBar.vue`: `style-bar.ts` (gemeinsame Werte der Auswahl, Felder Anfang/Ende, Beschriftung). Aus `CanvasEdge.vue`: `edge-view.ts`; aus `CanvasMarkers.vue`: `marker-shapes.ts` (Tabelle statt `v-if`-Kette); aus `CanvasShape.vue`: `shape-geometry.ts`. `CanvasView.vue` hat 105 Zeilen weniger und enthält nur noch Vue-Flow-Anbindung, Wächter und Zeitgeber. Die Komponenten behalten Texte, Klassen und DOM-Struktur.

Tests: 15 neue Unit-Dateien (`node-view`, `edge-view`, `marker-shapes`, `shape-geometry`, `style-bar`, `flow-view`, `sources`, `notice`, `leave`, `watch-files`, `images`, `file-fix`, `connect`, `drag`, `interaction-keys`; 104 Fälle neu, die bestehenden 92 bleiben) und 6 Komponententests (`CanvasView` 30, `CanvasNode` 15, `CanvasStyleBar` 10, `CanvasToolbar` 7, `CanvasMarkers` 3, `CanvasShape` 3). `CanvasView` und `CanvasNode` stubben `@xyflow/vue` mit `vi.mock`; Ziehen, Größenänderung und Messen von Vue Flow selbst sind nicht geprüft (Ziehen wird über die Ereignisse `nodeDragStart`/`nodeDrag`/`nodeDragStop` nur im Unit-Test der Sitzung geprüft). `CanvasEdge.vue` hat keinen Komponententest (`EdgeLabelRenderer` und `getPointAtLength` laufen nicht in happy-dom), seine Entscheidungen sind in `edge-view.test.ts`.

E2E: 3520 „Canvas: öffnen, verschieben, von außen ändern“ und 3550 „Doppelklick legt Knoten an, Ziehen legt/hängt Kante um“ bleiben Smoke (echtes Vue Flow, Ziehen mit der Maus, Wächter von außen; Ticket testarchitektur/50). Beide sind nicht vollständig durch Unit- oder Komponententests ersetzt; was der Doppelklick und das Umhängen entscheiden, ist es (`interaction-keys.test.ts`, `connect.test.ts`, `CanvasView.test.ts`).

Offen: Das Kriterium „Verhalten, Texte, Klassen und DOM-Struktur unverändert“ ist nur durch die vorhandenen und neuen Vitest-Tests belegt, E2E lief nicht; es bleibt offen, ebenso das Kürzen der E2E-Fälle und `npm run check`. Ticket quality/21 (Komplexitätsschwellen) ist nicht neu gemessen: `npm run quality -- health` listet `CanvasView.vue`, `CanvasNode.vue`, `CanvasStyleBar.vue` weiter.


**Koordinator (2026-12-08):** E2E nach den Wellen grün (Stufe `fake` 133 bestanden, danach verschlankt 90 bestanden; `real` 3, `sprache` 1), die beiden Canvas-Fälle eingeschlossen. Kein Canvas-Fall ist ganz gedeckt; Kürzen gehört zu Ticket architecture/56.

- 2026-12-24, Person (Luis): Gebaut bis auf das Kürzen der E2E-Fälle, das nach dem Kommentar vom 2026-12-08 zu architecture/56 gehört. Es fehlt das Urteil des Nutzers. Der Autopilot soll das Ticket nicht neu starten.
