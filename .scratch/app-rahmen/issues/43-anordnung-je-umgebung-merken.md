---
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
   - Neuer Eintrag `layouts: 'layouts.json'` in `APP_FILES` (`main/ports/app-data.ts`) mit `{ version: 1, [Pfad der Umgebung]: Anordnung }`, geschrieben mit `setKey`/`update` wie `new-session-choices.ts`; kein neuer Port. Vertrag und Route im Bereich `app`; der Renderer ruft sie nur aus einem Store (Lint-Regel technik/138).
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

- [ ] Mit gemerkter Anordnung steht im Kopf der Übersicht „Sessions“ vor „Beendet“ der Knopf „Anordnung öffnen · n Felder“ mit Miniatur; ein Klick öffnet die Anordnung unverändert mit dem zuletzt aktiven Feld; ohne Anordnung fehlt er; Kacheln in der Anordnung zeigen „in der Anordnung“ (E2E, auch nach einem Neustart)

- [ ] Ein Klick auf eine Kachel öffnet die Anordnung: Steht die Session schon in einem Feld, wird es aktiv, sonst ersetzt sie das aktive Feld
- [ ] Zurück zum Raster und wieder hinein: Felder, Teilerlage, aktives Feld und ungespeicherte Änderungen einer Datei sind unverändert da, ohne Rückfrage, auch mit einer geänderten Canvas (E2E mit `npm run test:e2e`)
- [ ] Ersetzen, Schließen, Umgebung wechseln oder schließen, Fenster schließen und Cmd+Q fragen bei ungespeicherten Änderungen einzeln; „Abbrechen“ lässt alles offen
- [ ] Nach einem Neustart der App zeigt die Umgebung zuerst das Raster; ein Klick auf eine Kachel einer gemerkten Session öffnet die gemerkte Anordnung mit diesem Feld aktiv (E2E)
- [ ] Eine gemerkte, inzwischen beendete Session steht als Leseansicht mit „Fortsetzen“ im Feld; eine gelöschte Datei oder archivierte Session fällt weg, die Nachbarn bekommen den Platz (Unit-Test des Ladens)
- [ ] `layouts.json` hat `version`, wird atomar über `AppData` geschrieben, gedrosselt und beim Schließen des Fensters; eine kaputte oder neuere Datei wird ignoriert (Unit-Test)
- [ ] Eine gemerkte Session mit neuer ID (`replaces`) steht nach dem Laden im selben Feld (Unit-Test)
- [ ] Leere Felder und das Vergrößern werden nicht gemerkt; Pfade stehen relativ zur Umgebung
- [ ] Spezifikation Session-App 8.2 angepasst
- [ ] `npm run check` grün

## Comments

- 2026-12-09: Knopf „Anordnung öffnen“ beim Clickdummy entschieden ([`prototype/felder/`](../prototype/felder/README.md), `#grid`).
