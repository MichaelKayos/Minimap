# Job 13: Änderungen nachvollziehen

> Wenn Agenten etwas geändert haben, will ich sehen, was sich geändert hat und von wem, damit ich es prüfen kann.

`describe` je Use Case: `Änderungen nachvollziehen › <Use Case>`. Bestand und Herkunft der Fälle: testing/56, `## Comments`.

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht ohne Git.

`ausgangslage.mjs` legt je Journey zusätzlich an (`makeRepo`, vor `openProject()`):

- **`.git/HEAD`** auf `main`: Daraus liest der Hauptprozess den Branch der Statusleiste.
- **Antworten von git** (`git-antworten.json` im Testprofil, gelesen vom Ersatzteil in `tests/fakes/platform.ts`): ein Repo auf `main`, gleichauf mit `origin/main`, mit den Commits „Erste Fassung“ und „Karte zeichnen“ (Nachricht „Mit Legende.“) von Ada Lovelace. „Karte zeichnen“ ändert `karte.md`: `alt` raus, `neu` und `Legende` rein. Im Arbeitsordner ist `notiz.md` geändert.

`afterEach` löscht `.git` und `git-antworten.json` und setzt `gitBar` in den Einstellungen auf den Standard zurück: Offen, Breite und zugeklappte Abschnitte merkt die Leiste je Ordner.

Ersatzteile: git antwortet aus Aufzeichnungen. Echt sind IPC, Fenster, Fokus und das Menü des Hauptprozesses.

## 1. Sehen, was sich geändert hat

Datei: `git-leiste-oeffnen.e2e.mjs`

- **Auslöser:** Branch und Zustand in der Statusleiste anklicken; „Git-Leiste“ im Menü (⌘⇧G bzw. Strg+Umschalt+G).
- **Ergebnis:** Die Git-Leiste ganz rechts nennt die geänderten Dateien im Arbeitsordner, den Upstream mit Zustand und den Verlauf des Branches; ihr Branch-Menü liegt ganz im Fenster.
- **Grenzen:** git (Status, Diff, Log) über IPC, Fenster (Lage des Menüs). Abzweig: das Menü des Hauptprozesses.

### Journey: Die Git-Leiste nennt die geänderte Datei, den Upstream und den Verlauf von main

1. Umgebung Nordlicht als Repo auf `main` öffnen → die Statusleiste nennt „main 1 Änderung“, keine Git-Leiste.
2. „main 1 Änderung“ anklicken → die Git-Leiste steht da, der Knopf ist aufgeklappt.
3. → „Änderungen“ nennt „geändert notiz.md 1 Zeilen hinzu, 0 weg“.
4. → der Kopf nennt „origin/main“ und „gleichauf“.
5. → „Verlauf von main“ nennt „Karte zeichnen“ und „Erste Fassung“.
6. „main – Branch-Menü“ → das Menü „Branch-Menü“.
7. → das Menü liegt ganz im Fenster, obwohl die Leiste ganz rechts steht.
8. „main – Branch-Menü“ noch einmal → das Menü ist zu.

### Journey (Abzweig): Das Menü „Git-Leiste“ öffnet und schließt die Leiste

1. Umgebung Nordlicht als Repo auf `main` öffnen → keine Git-Leiste, der Knopf in der Statusleiste ist zugeklappt.
2. „Git-Leiste“ im Menü → die Git-Leiste steht da, der Knopf ist aufgeklappt.
3. „Git-Leiste“ im Menü noch einmal → die Leiste ist weg, der Knopf zugeklappt.

## 2. Einen Commit prüfen

Datei: `commit-pruefen.e2e.mjs`

- **Auslöser:** Klick auf einen Commit im Verlauf der Git-Leiste, dann auf eine seiner Dateien.
- **Ergebnis:** Die Details nennen Nachricht, Autor und geänderte Dateien; der Diff der Datei liegt als Overlay im Hauptbereich, Esc und „Feld schließen“ führen zur Ansicht davor zurück.
- **Grenzen:** git (`show`) über IPC, Fenster und Fokus (Esc).

### Journey: Nachricht, Autor und Diff eines Commits stehen da, Esc und ✕ führen zur Ansicht davor

1. Umgebung Nordlicht als Repo auf `main` öffnen, Git-Leiste öffnen → „Karte zeichnen“ im Verlauf, zugeklappt.
2. „Karte zeichnen“ anklicken → die Details „Commit ccccccc“ nennen „Mit Legende.“.
3. → die Details nennen „Ada Lovelace“ und „geändert karte.md 2 Zeilen hinzu, 1 weg“.
4. `karte.md` anklicken → der Hauptbereich zeigt den Diff „karte.md“.
5. → die Zeilen „2 entfernt alt“, „2 hinzugefügt neu“ und „3 hinzugefügt Legende“.
6. Esc → der Diff ist weg, das Raster „Sessions“ steht wieder da.
7. `karte.md` noch einmal anklicken → der Diff „karte.md“.
8. „Feld schließen“ → der Diff ist weg, das Raster „Sessions“.
