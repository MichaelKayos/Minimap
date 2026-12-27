# 41: Explorer und Dateisuche: Hauptprozess und Store mit Vitest prüfen

**Früher:** `testing/87`, davor `codebase-quality/44`

**What to build:** Dateiwächter, Dateiliste der Suche, das Öffnen von Programmen, die Rückfragen beim Löschen, die Sperre der Suche und die Tippsuche im Baum haben Unit-Tests ohne DOM; drei E2E-Fälle sind entfernt.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] `src/main/explorer/watch.test.ts` (neu, Temp-Ordner wie `canvas-watch.test.ts`, Ereignis gefakt statt gewartet): Der Baum folgt dem Dateisystem (646).
- [x] `src/main/explorer/file-search.test.ts` (neu): `.git` und `node_modules` kommen in die Liste, Inhalte nicht (6516).
- [x] `src/main/explorer/open-entry.test.ts` erweitert: `.bat` fragt mit Text, Knopfreihenfolge, `defaultId` und `cancelId` (5403).
- [x] `src/renderer/src/stores/deleting.test.ts` erweitert: Zweitfrage und Hinweise beim Löschen von Ordnern und Canvas (816).
- [x] `src/renderer/src/stores/terminals.test.ts`: Die Suche öffnet sich nicht über einem Dialog (6561).
- [x] Tippsuche und PageUp/PageDown aus `FileExplorer.vue` in eine `.ts`-Funktion gezogen und getestet (676).
- [ ] E2E: 816, 5403, 6561 entfernt. (Offen: Der Koordinator entfernt sie nach einem E2E-Lauf.)
- [x] `npm run check` grün. (Offen: nur Vitest der betroffenen Dateien, `typecheck`, ESLint und oxlint liefen grün; `check` läuft der Koordinator.)

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. Die übrigen Explorer- und Suchfälle entfernt Ticket testing/45. Das Herausziehen der Tippsuche ändert App-Code; Ticket quality/21 (Komplexität Explorer und Canvas) arbeitet ebenfalls an `FileExplorer.vue`, also abstimmen. Dateiwächter-Tests mit gefaktem Ereignis, nicht mit echter Wartezeit (vgl. die wackeligen Unit-Tests `testarchitektur/57`, `testarchitektur/59`).

### Umsetzung

- `src/main/explorer/watch.test.ts`: chokidar gefakt, das rohe Ereignis löst der Test selbst aus (kein Warten auf das Dateisystem). Neue und gelöschte Datei, kein zweites Melden ohne Änderung, Wächter nur für gezeigte Ordner, Ereignis für einen Ordner liest die Ordner darunter neu, nicht lesbarer Ordner, Ende mit dem Fenster.
- `src/main/explorer/file-search.test.ts`: `.git` und `node_modules` stehen in der Liste, Inhalte nirgends; neue Liste beendet die alte; Beenden schweigt.
- `src/main/explorer/open-entry.test.ts`: `openEntry` mit gefaktem `showMessage` und `shell`: Text, Knöpfe (Windows und macOS), `defaultId` 0, `cancelId` 2, Abbrechen / Zeigen / Öffnen, Dokument ohne Rückfrage.
- `src/renderer/src/stores/deleting.test.ts`: Ordner mit offener Datei, Zweitfrage ohne Papierkorb (Vorgabe „Abbrechen“), endgültig löschen, `.minimap`-Warnung samt Fehlerhinweis, `.git` nur an der Wurzel.
- Statt `terminals.test.ts` (gemeinsam genutzt) steht der Test zur Suche über einem Dialog in `src/renderer/src/stores/terminals.explorer.test.ts` (neu).
- Aus `FileExplorer.vue` herausgezogen nach `src/renderer/src/explorer-navigation.ts` (Verhalten gleich): Tippsuche (`TypeAhead`), Seitengröße und Ziel von Bild auf/ab, Überspringen von Hinweiszeilen. Test: `explorer-navigation.test.ts`. Ticket quality/21 arbeitet ebenfalls an `FileExplorer.vue`: abstimmen.

### Von Unit-Tests ganz gedeckte E2E-Fälle

- `fragt vor „Im Standardprogramm öffnen“ bei einer .bat, „Im Ordner zeigen“ ist die Vorgabe` (5403): vollständig. Offen bleibt nur, dass der Menüeintrag „Im Standardprogramm öffnen“ `openEntry` erreicht.
- `öffnet sich nicht über einem Dialog` (6561): vollständig für die Regel im Store. Nicht gedeckt: das echte `dialog:modal` im Dokument (hier ein Dokument-Fake).
- `löscht einen aufgeklappten Ordner mit offener Datei, fragt ohne Papierkorb eigens und warnt vor .minimap (dateien/24)` (816): Fragen, Texte, Knopfreihenfolge, Vorgaben, Hinweis und Schließen der Ansicht gedeckt, die Canvas-Frage steht schon in „Löschen mit offener Canvas“. Nicht gedeckt: dass der Hauptprozess wirklich in den Papierkorb legt oder endgültig löscht und die Dateien von der Platte verschwinden, dass eine Canvas mit Textfeld sich nicht neu schreibt, und die Darstellung des Hinweises.

### Nur teilweise gedeckt (bleiben bis Ticket 42)

- 646 (Explorer folgt dem Dateisystem): Wächter gedeckt; „Alle zuklappen“ und Dialog Neue Session fehlen.
- 676 (Tippsuche): Logik gedeckt; Fußleiste, Ziehen-Hinweis, Fokus und Reihenfolge der Bereiche fehlen.
- 6516 (Strg+P): Dateiliste gedeckt; Pfad nur bei gleichen Namen, Tastenkürzel und „Keine Datei passt“ gehören zur Komponente.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Alle Unit-Kriterien sind erledigt; das E2E-Kriterium ist durch Journeys überholt. Empfehlung: **schließen**.
  - Erledigt (Unit): `tests/unit/main/explorer/watch.test.ts`, `file-search.test.ts`, `open-entry.test.ts`, `tests/unit/renderer/src/stores/deleting.node.test.ts` (Block „Löschen von Ordnern ohne Papierkorb und der Ordner .minimap (dateien/24)“, gelesen), `terminals.explorer.node.test.ts`, `tests/unit/renderer/src/stores/dialogs.test.ts` („öffnet die Suche über keinem Overlay …“, gelesen) sind vorhanden.
  - E2E „816, 5403, 6561 entfernt“: 6561 (Suche nicht über einem Dialog) ist nach testing/51 (Zeile 18-c) Unit-Sache und steht in `dialogs.test.ts`; offen bleibt nur das echte `dialog:modal` im Dokument (der Test nimmt ein Dokument-Fake), von testing/51 hingenommen. 816 und 5403 sind **nicht** entfernt, sondern Journeys (die Box ist überholt, nicht erfüllt): 816 in `tests/e2e/jobs/04-projektdateien-lesen-und-aendern/dateien-loeschen.e2e.mjs` (drei Journeys: Papierkorb, ohne Papierkorb mit Zweitfrage und „Endgültig löschen“, `.minimap` mit Warnung und Hinweis mit Grund); 5403 in `im-standardprogramm-oeffnen.e2e.mjs` („Eine .bat startet erst nach „Öffnen“; die Vorgabe zeigt sie nur im Ordner“). Damit ist auch der Rest aus dem Kommentar oben (Menüeintrag erreicht `openEntry`, echtes Löschen im Hauptprozess, Darstellung des Hinweises) abgedeckt; beide Dateien habe ich gelesen.
  - Rest: keiner.
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen: Unit-Kriterien erledigt, E2E-Fälle leben als Journeys (ADR 0022).
