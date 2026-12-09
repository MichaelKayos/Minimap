---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 37: Anordnung als Modell, ohne sichtbare Änderung

**What to build:** Das Modell der zwei Hälften (`Half = 'primary' | 'secondary'`) wird zu einem Baum aus Feldern mit fester ID. Stores, Verträge und Oberfläche arbeiten mit Feld-IDs; für den Nutzer ändert sich nichts.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Modell“ und „Aufbau“. Stand 2026-12-09 (nach technik/136):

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

- [ ] `Half`, `'primary'` und `'secondary'` als Bezeichnung von Hälften kommen in `src/` nicht mehr vor (außer in Migrationshinweisen in Kommentaren, falls nötig)
- [ ] Das Modul der Anordnung ist frei von Vue und hat Unit-Tests für Teilen in vier Richtungen, Schließen mit Auflösen von Teilungen, Ersetzen, Nachbar in Richtung, Feld nach Inhalt und die Grenze des Teilers
- [ ] `/clear` in einer Session in einem Feld: Das Feld bleibt und folgt der neuen ID (Unit-Test im Modell; der bestehende Test zu `/clear` bleibt grün)
- [ ] Die Slots von Vorschau und Canvas sind Feld-IDs; der Hauptprozess prüft sie und räumt Wächter beim Schließen eines Feldes ab (Unit-Test)
- [ ] Alle bestehenden E2E-Tests zur Teilung laufen mit `npm run test:e2e` unverändert grün (`tests/e2e/minimap.e2e.mjs`: „Datei neben das Vollbild ziehen“ für dateien/06 und 05, „Session aus dem Raster-Popup daneben ziehen“ für sessions/24, „schreibt nur in die aktive Hälfte“; `tests/e2e/session-baum.e2e.mjs` „Daneben öffnen“). 17 und 30 sind nur als Unit-Tests abgedeckt; diese bleiben grün. Fehlschläge, die schon vorher bestanden (etwa dateien/26, erste Taste nach dem Neuladen), stehen mit Nachweis unter Comments
- [ ] Für den Nutzer ändert sich nichts. Dateien/06, sessions/24 und 05 gelten weiter, der Code-Review vergleicht mit ihren Kriterien
- [ ] `npm run check` grün, auch mit den fallow-Grenzen und den tsconfig-Schaltern aus codebase-quality/63, 67, 68

## Comments
