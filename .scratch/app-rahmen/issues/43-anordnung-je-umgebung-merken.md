---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 43: Anordnung je Umgebung merken

**What to build:** Minimap merkt sich die Anordnung je Umgebung im Benutzerdatenordner (neuer Eintrag `layouts` in `APP_FILES`, Datei `layouts.json`). Zurück zum Raster fragt nicht mehr nach ungespeicherten Änderungen, denn die Anordnung bleibt erhalten.

**Type:** task

**Blocked by:** 39

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Zurück zum Raster und ungespeicherte Änderungen“ und „Merken je Umgebung“. Entscheidungen 7, 11, 12, 18 und 19 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

Heute fragt `backToGrid()` in `stores/terminals.ts` über `leaving(allHalves, back)` (`stores/leave-guards.ts`) nach und gibt die Teilung auf. Andere Dateien je Umgebung im Benutzerdatenordner: `window-state.json` und `workflow.json` über `AppData` (`main/ports/app-data.ts`).

## Was gebaut wird

1. **Zurück zum Raster ohne Abbau:**
   - Cmd/Ctrl+Shift+G und „Alle Sessions“ verlassen die Anordnung ohne Rückfrage. Esc folgt in 41.
   - Felder, Dateien mit ungespeicherten Änderungen und Terminals bleiben im Fenster erhalten. Dateien werden nicht neu geladen, Entwürfe gehen nicht verloren.
   - Über eine Kachel oder den Explorer kommt die Anordnung zurück: Steht die Session der Kachel schon in einem Feld, wird es aktiv, sonst ersetzt sie das aktive Feld (Regel aus 39, jetzt auch für Kacheln).
2. **Rückfragen:**
   - Gefragt wird nur noch, wenn eine Datei mit ungespeicherten Änderungen ihr Feld verlässt: ersetzt, geschlossen, beim Wechseln oder Schließen der Umgebung, beim Schließen des Fensters und bei Cmd+Q.
   - Bei mehreren Dateien einzeln, wie heute in `confirmLeave`. Das gilt auch für die Rückfragen einer Canvas (`leaveGuards` und `unsavedChecks` im Terminals-Store): Zurück zum Raster fragt auch dort nicht mehr.
3. **Speichern:**
   - Neuer Eintrag `layouts: 'layouts.json'` in `APP_FILES` (`main/ports/app-data.ts`) mit `{ version: 1, [Pfad der Umgebung]: Anordnung }`, geschrieben mit `setKey`/`update` wie `new-session-choices.ts`; kein neuer Port. Vertrag und Route im Bereich `app`; der Renderer ruft sie nur aus einem Store (Lint-Regel architecture/77).
   - Die Anordnung umfasst Baum, Inhalte (Session-ID und ob Leseansicht, Pfad relativ zur Umgebung), Anteile der Teiler und das aktive Feld. Leere Felder und das Vergrößern gehören nicht dazu.
   - Geschrieben wird atomar und gedrosselt (etwa 500 ms) nach jeder Änderung und beim Schließen des Fensters. Der Weg läuft über einen IPC-Eintrag im Vertrag.
4. **Laden beim Öffnen der Umgebung:**
   - Es erscheint das Raster, die Anordnung steht bereit.
   - Ein Feld fällt weg, wenn seine Datei nicht mehr existiert oder seine Session gelöscht oder archiviert ist.
   - Eine beendete Session steht als Leseansicht mit „Fortsetzen“ im Feld.
   - Hat eine gemerkte Session inzwischen eine neue ID (`/clear`, `/bg`; Feld `replaces` der Session), folgt das Feld der neuen ID. Ändert sich die ID, während die Umgebung offen ist, wird die Anordnung mit der neuen ID gespeichert.
   - Fällt alles weg, gibt es keine Anordnung.
   - Eine Datei mit unbekanntem `version` oder kaputtem Inhalt wird ignoriert, ohne Meldung.
5. **Spezifikation:** Abschnitt 8.2 der Spezifikation Session-App: Die Liste der Wege, die nachfragen, verliert „◀ Raster“ (heute: zurück zum Raster) und Esc, mit Hinweis auf den Plan.

## Abnahmekriterien

- [x] Mit gemerkter Anordnung steht im Kopf der Übersicht „Sessions“ vor „Beendet“ der Knopf „Anordnung öffnen · n Felder“ mit Miniatur; ein Klick öffnet die Anordnung unverändert mit dem zuletzt aktiven Feld; ohne Anordnung fehlt er; Kacheln in der Anordnung zeigen „in der Anordnung“ (E2E, auch nach einem Neustart)

- [x] Ein Klick auf eine Kachel öffnet die Anordnung: Steht die Session schon in einem Feld, wird es aktiv, sonst ersetzt sie das aktive Feld
- [x] Zurück zum Raster und wieder hinein: Felder, Teilerlage, aktives Feld und ungespeicherte Änderungen einer Datei sind unverändert da, ohne Rückfrage, auch mit einer geänderten Canvas (E2E mit `npm run test:e2e`)
- [x] Ersetzen, Schließen, Umgebung wechseln oder schließen, Fenster schließen und Cmd+Q fragen bei ungespeicherten Änderungen einzeln; „Abbrechen“ lässt alles offen
- [x] Nach einem Neustart der App zeigt die Umgebung zuerst das Raster; ein Klick auf eine Kachel einer gemerkten Session öffnet die gemerkte Anordnung mit diesem Feld aktiv (E2E)
- [x] Eine gemerkte, inzwischen beendete Session steht als Leseansicht mit „Fortsetzen“ im Feld; eine gelöschte Datei oder archivierte Session fällt weg, die Nachbarn bekommen den Platz (Unit-Test des Ladens)
- [x] `layouts.json` hat `version`, wird atomar über `AppData` geschrieben, gedrosselt und beim Schließen des Fensters; eine kaputte oder neuere Datei wird ignoriert (Unit-Test)
- [x] Eine gemerkte Session mit neuer ID (`replaces`) steht nach dem Laden im selben Feld (Unit-Test)
- [x] Leere Felder und das Vergrößern werden nicht gemerkt; Pfade stehen relativ zur Umgebung
- [x] Spezifikation Session-App 8.2 angepasst
- [x] `npm run check` grün

## Comments

- 2026-12-09: Knopf „Anordnung öffnen“ beim Clickdummy entschieden ([`prototype/felder/`](../prototype/felder/README.md), `#grid`).
- 2026-12-09 (Umsetzung):
  - **Aufbau:** Die Anordnung lebt im View-Store weiter, solange Raster, Liste oder Board vorn liegen (`parked`, `arrangement`, `park()`, `unpark()`, `offerRemembered()`, `refreshParked()`, `dropParked()` in `stores/view.ts`). `LayoutArea` bleibt dabei gemountet, nur `visibility: hidden` und `inert`: Dateien behalten Entwürfe und Rückfragen (ihre Wächter bleiben angemeldet, darum fragen Fenster schließen, Umgebung wechseln und Cmd+Q weiter einzeln), eine Canvas ihren Stand. Terminals hängen dann wieder an ihrer Kachel. Es gibt höchstens eine Anordnung je Fenster.
  - **Merken:** Vertrag `app.layout` / `app.setLayout` (`shared/contract/stored-layout.ts`, Schema mit Grenzen, nur relative Pfade ohne `..`), Route in `ipc/routes/app.ts`, Schlüssel ist die Umgebung des Fensters aus dem Register, nie ein Pfad der Oberfläche. `main/windows/layout-store.ts` schreibt über `AppData.update` gedrosselt (500 ms) mit einem Schreiber je Fenster, den der Bereich des Fensters beim Schließen, Neuladen oder Absturz leert. Renderer: `stores/layout-memory.ts` (lädt erst, wenn die Sessions da sind; schreibt erst nach dem Laden), reine Logik in `shell/layout-memory.ts` (`toStored`, `fromStored`, `refresh`, `resolveWith`, `miniature`).
  - **Esc:** Esc in einer einzelnen Datei oder Leseansicht geht denselben Weg wie zurück zum Raster und fragt darum auch nicht mehr; Esc in einem geteilten Feld schließt es weiter mit Rückfrage. Den Rest regelt 41.
  - **Über das Ticket hinaus, damit es bei einer Anordnung je Fenster bleibt:** „Neue Session“ aus dem Raster mit behaltener Anordnung startet wie bisher im Vollbild und ersetzt danach das aktive Feld der Anordnung (über `terminals.show`, mit Rückfrage bei ungespeicherter Datei); „Fortsetzen“ im Menü der Kachel öffnet die Leseansicht wie ein Klick auf die Kachel (`openSession`) statt alle Felder zu schließen. Zurück und Vor (bis 44): Ist das Ziel die behaltene Anordnung, kommt sie unverändert zurück; eine andere Anordnung fragt vorher nach Ungespeichertem in der behaltenen (`terminals.dropArrangement`).
  - **Grenzen:** Eine Leseansicht in der behaltenen Anordnung folgt einer neuen ID beim nächsten Abgleich der Sessions (`refreshParked`), nicht erst beim Öffnen. Eine Session, die hinter dem Raster endet, steht beim Öffnen als Leseansicht im Feld (wie nach einem Neustart), statt dass ihr Feld schließt. Verschobene Dateien fallen erst beim nächsten Laden weg (wie gelöschte).
  - **E2E-Rahmen:** `fake/support/nordlicht.mjs` setzt die gemerkte Anordnung zwischen den Fällen zurück (`setLayout(null)` vor dem Neuladen, `layouts.json` löschen ohne Fenster); `expectGrid` prüft „nicht sichtbar“ statt „nicht im Dokument“. `11-datei-bearbeiten`: Der Fall zur Rückfrage bei Esc prüft jetzt Q11 (keine Rückfrage beim Zurück, Rückfrage beim Ersetzen), `leaveDiscarding` verwirft über eine andere Datei. Die volle Suite lief nicht (nur die Läufe unten); andere Fälle, die nach einer Teilung über eine Kachel ins Vollbild wollen, könnten jetzt die Anordnung sehen.
  - **Prüfung:** `npm run check` grün (492 Dateien, 5456 Tests; fallow ohne Befund). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates`: Exit 0, nichts schlechter als die Basis. Den Hinweis `css-dead-surface .top` in EnvironmentView.vue nennt fallow gegen diese Basis „introduced“; gegen den Stand vor diesem Ticket (`--base HEAD~1` vor dem ersten Commit von 43) heißt er „inherited“, und dort steht „No introduced issues“. „in der Anordnung“ hängt per `hidden` statt `v-if` an der Kachel, damit die Vorlage von SessionTile.vue nicht komplexer wird. Einstieg: eager 1337289 Bytes bei 1315076 und Toleranz 0,1, Budget unverändert.
  - **E2E (nur Stufe „fake“, auf dem letzten Build):** `app-rahmen/43` 5 bestanden: 2 Fälle umgeschrieben (`11-datei-bearbeiten`, `14` „behält mit ◀ Raster die Teilung“), 3 neu in `14` (Anordnung öffnen mit Teilerlage und Ungespeichertem, dazu hinter dem Raster Fenster schließen, App beenden, Kachel ersetzt die Datei und ✕ am Feld, jeweils mit „Abbrechen“; Canvas; Kacheln und Neustart). Gegenprobe: `app-rahmen/38` 4, `39` 2, `40` 7, `42` 5, „Datei bearbeiten“ 9 (darin Umgebung wechseln, Fenster schließen, App beenden), „Session aus dem Raster-Popup“ 4, „Mit der Tastatur durch die App“ 2, und einzeln alle übrigen Fälle in `tests/e2e/fake`, die `backToGrid()` aufrufen (aus 02, 04, 05, 06, 07, 08, 13, 19, 22; je bestanden). Angepasst, weil sie das alte Verhalten annahmen: `15-tastatur` (vor „Beendet“ steht jetzt „Anordnung öffnen“), `16-popup-ziehen` (die Kachel bringt die Anordnung mit der Datei zurück).
  - **Nicht geprüft:** die volle E2E-Suite (Fälle, die Esc ohne `backToGrid()` nutzen, liefen nur, soweit sie in den Läufen oben stecken), macOS (Cmd+Q dort nur über den gemeinsamen Weg mit Windows), ein echtes `claude` (nur der Fake). Umgebung wechseln hinter dem Raster ist nicht eigens als E2E geprüft; es geht über denselben Weg wie das Schließen des Fensters (`askToLeave`), der hinter dem Raster geprüft ist.
- 2026-12-10, Merge von PR 20 (dateien/29): `AppData` setzt und entfernt `version` jetzt selbst, eine Datei ohne `version` gilt als Fassung 1. `layout-store.ts` prüft `version` darum nicht mehr selbst. Eine neuere Fassung überschreibt es weiter nicht (der Adapter verweigert das Schreiben); beim Lesen sieht es die Fassung nicht mehr, nur das Schema je Eintrag (`storedLayout`) sortiert Unbekanntes aus. Der Unit-Test nimmt den Fall „neuere Fassung beim Lesen“ darum heraus und prüft „ohne `version` gilt Fassung 1“.
- 2026-12-10, CI rot in `14-datei-neben-vollbild` (Fälle `:1200` aus 43, `:1593` aus 41, `:1814` aus 44, macOS und Windows):
  - **Ursache:** Die drei Fälle prüften nach dem Tippen `section.field.active .unsaved` („ungespeichert ·“ in der Pfadzeile). Diese Zeile blendet `FilePreview.vue` unter 390 px Feldbreite gewollt aus (`@container (max-width: 390px)`). Das CI-Fenster misst 1024 × 684 (Fehlerbild im Artefakt), zwei Felder nebeneinander sind dort je unter 390 px breit; lokal unter xvfb ist das Fenster größer, darum war es dort grün. Nicht terminal/35: Schon der Stand `4e821931` (vor der Terminal-Arbeit) scheiterte auf CI mit denselben drei Fällen (Lauf 48466047973), der letzte grüne Lauf war `9e16b2ba`, vor dem Merge der Felder.
  - **Änderung:** Nur der Test. Die drei Fälle und die Gegenprobe nach dem Speichern (`:1308`) prüfen das Zeichen `*` am Namen (`.file-label .dirty`), das bei jeder Breite steht. Die App bleibt, wie sie ist.
  - **Geprüft:** Fall `:1200` lokal mit dem Fenster auf 1024 × 684 (vorübergehend `resizeContent` im Fall) vor der Änderung rot wie auf CI („hidden“), danach grün; ebenso `:1593` und `:1814` bei 1024 × 684 grün. Danach ohne die Größenänderung `14-datei-neben-vollbild` ganz: 41 bestanden; Stufe `fake` ganz: 140 bestanden, 7 übersprungen, keiner gescheitert. Nicht geprüft: macOS und Windows selbst (nur das Fenstermaß nachgestellt).
- 2026-12-11: 56 und 59 erweitern denselben Vertrag. Die bisherige Wiederherstellung freier Arbeitsanordnungen liest weiter v1; dauerhafte Vorlagenplätze und benannte Ansichten behalten bei fehlendem Inhalt die Geometrie.
