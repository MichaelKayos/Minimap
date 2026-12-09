---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 38: Felder teilen und schließen

**What to build:** Der Hauptbereich lässt sich beliebig oft neben- und untereinander teilen: über vier Randzonen an jedem Feld, das Kontextmenü und zwei Kürzel. ✕ gibt den Platz an den Nachbarn. Jedes Feld ist mindestens 240 × 160 px groß.

**Type:** task

**Blocked by:** 37

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Modell“, „Teilen“, „Schließen und Verschieben“ (nur Schließen) und „Teiler“. Entscheidungen 1, 2, 5, 14 und 20 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

## Was gebaut wird

1. **Rekursive Darstellung:** Teilungen und Felder, beliebig verschachtelt.
   - Eine Feld-Komponente ersetzt `TerminalHalf.vue` und `SecondHalf.vue`.
   - Jedes Feld hat die zweizeilige Kopfzeile von heute (`SessionHeader.vue`; Plan, „Kopfzeile eines Feldes“):
     - bei einer Session Titel, darunter Status als Wort, Model, Ort, Subagents und das verknüpfte Ticket (`TicketLink.vue`) oder „Verknüpfen …“;
     - bei einer Datei Name, darunter „ungespeichert“ und Pfad;
     - rechts die Knöpfe Raster-Popup, Vergrößern (sobald 42 da ist), ⋯ und ✕; Umbenennen und Beenden stehen im ⋯-Menü.
   - Vorlage für Aussehen und Verhalten ist der Clickdummy [`prototype/felder/`](../prototype/felder/README.md).
2. **Randzonen:** Beim Ziehen einer Datei aus dem Explorer oder einer Session aus dem Raster-Popup zeigt jedes Feld vier Randzonen, auch wenn schon geteilt ist.
   - Über einer Zone teilt sich das Feld als Vorschau.
   - Loslassen öffnet den Inhalt im neuen Feld; Abbruch oder Verlassen stellt den Stand vorher her.
   - Mitte eines Terminals: `@pfad` wie heute. Ordner: keine Zonen.
3. **Äußerer Rand:**
   - An allen vier Rändern des ganzen Hauptbereichs liegt je ein Streifen von etwa 28 px, der den Randzonen der Felder vorgeht; in einer Ecke gilt der nähere Rand.
   - Loslassen links oder rechts öffnet den Inhalt als neue Spalte über die ganze Höhe, oben oder unten als neue Zeile über die ganze Breite. Gibt es schon Spalten beziehungsweise Zeilen, bekommt der Neue einen gleichen Anteil, sonst die Hälfte.
4. **Raster-Popup** (`SplitSessionButton.vue`, sessions/24): Der Knopf steht in der Kopfzeile jedes Feldes mit Inhalt und ist immer bedienbar. Sessions, die schon in einem Feld stehen, bleiben im Popup ausgegraut. Ziehen einer Kachel daraus nutzt die Randzonen aller Felder.
5. **Kontextmenü** im Explorer: „Rechts daneben öffnen“ und „Darunter öffnen“ statt „Daneben öffnen“. Die Datei öffnet sich neben dem aktiven Feld.
6. **Kürzel** im Menü „Gehe zu“: Cmd/Ctrl+Shift+D teilt das aktive Feld nach rechts, Cmd/Ctrl+Shift+U nach unten. Das neue Feld ist leer und wird aktiv.
7. **Leeres Feld:**
   - Es zeigt „Session wählen“ (die Auswahl wie heute beim Teilen), „Neue Session“ (Schnellstart in diesem Feld) und „Datei wählen“ (die Dateisuche, Ziel dieses Feld).
   - Bricht man ab, bleibt es leer.
8. **Mindestgröße** 240 × 160 px, **ohne Grenze für die Zahl der Felder:**
   - Ist ein Feld zum Teilen zu klein, geben seine Nachbarn Platz ab.
   - Reicht der ganze Hauptbereich nicht, wird die Anordnung größer, und der Hauptbereich rollt; das neue oder aktive Feld wird ins Bild gerollt.
   - Randzonen, Menüpunkte und Kürzel zum Teilen gibt es darum immer.
9. **Teiler** zwischen allen Kindern einer Teilung, waagerecht und senkrecht.
   - Bedienung wie heute: Ziehen, Pfeiltasten ±3 %, Pos1 und Ende.
   - Grenze ist die Mindestgröße beider Nachbarn.
   - Die Größe der PTY wird gedrosselt.
10. **Schließen:**
   - ✕ gibt den Platz an den Nachbarn im selben Strang; beim letzten Feld bleibt das Vollbild.
   - Bei ungespeicherten Änderungen kommt die Rückfrage wie heute.
   - Eine Session bleibt angehängt.
11. **Spezifikation:** In der Spezifikation Session-App bekommen Abschnitte 5.4, 8.2 und 8.4 einen Hinweis „Korrigiert durch [Felder im Hauptbereich](../../app-rahmen/specs/felder.md)“, und „Hälfte“ wird dort zu „Feld“.

## Abnahmekriterien

- [x] Randzonen oben, unten, links und rechts an jedem Feld, auch wenn schon geteilt ist; Loslassen teilt dieses Feld in der Richtung, Abbruch stellt den Stand vorher her
- [x] Ziehen an den äußeren linken oder rechten Rand des Hauptbereichs öffnet den Inhalt als Spalte über die ganze Höhe, an den oberen oder unteren als Zeile über die ganze Breite, auch wenn darunter ein Feld mit eigener Randzone liegt; bei bestehenden Spalten oder Zeilen mit gleichem Anteil (Unit-Test im Modell, E2E)
- [x] Ziehen aus dem Explorer und aus dem Raster-Popup nutzt dieselben Zonen; Mitte eines Terminals fügt weiter `@pfad` ein; Ordner zeigen keine Zonen
- [x] Der Knopf für das Raster-Popup steht in jeder Kopfzeile; Sessions in einem Feld sind im Popup ausgegraut
- [x] Kontextmenü „Rechts daneben öffnen“ und „Darunter öffnen“ öffnet die Datei im neuen Feld neben dem aktiven
- [x] Cmd/Ctrl+Shift+D und Cmd/Ctrl+Shift+U teilen das aktive Feld in ein leeres, aktives Feld mit „Session wählen“, „Neue Session“ und „Datei wählen“
- [x] Kein Feld wird kleiner als 240 × 160 px, weder durch Teilen noch durch einen Teiler noch durch Verkleinern des Fensters; die Zahl der Felder ist nicht begrenzt: erst geben Nachbarn Platz ab, dann rollt der Hauptbereich, und das neue Feld ist im Bild (Unit-Test für die kleinste Größe eines Teilbaums, E2E mit 13 Feldern)
- [x] ✕ gibt den Platz an den Nachbarn im selben Strang; verschachtelte Teilungen lösen sich richtig auf (Unit-Test im Modell, E2E mit drei Feldern)
- [x] Jedes Feld hat die zweizeilige Kopfzeile mit Status als Wort, Model, Ort, Subagents und verknüpftem Ticket (Klick öffnet es im Board) oder Name, „ungespeichert“ und Pfad; unter 390 px Breite bleiben Statuswort und Ticket, der Rest fällt weg
- [x] Terminals passen ihre Größe beim Teilen, Schließen und Ziehen eines Teilers an, gedrosselt wie in 05
- [ ] Von Hand: acht Terminal-Felder gleichzeitig laufen ohne verlorene WebGL-Darstellung (oder fallen sauber auf den DOM-Renderer zurück); Ergebnis unter Comments
- [x] Spezifikation Session-App: Hinweise in 5.4, 8.2 und 8.4, „Hälfte“ durch „Feld“ ersetzt
- [x] E2E (`npm run test:e2e`): drei Felder in zwei Richtungen teilen, eines schließen, Teiler per Tastatur verschieben, Grenze der Mindestgröße
- [ ] `npm run check` grün

## Comments

- 2026-12-09: Clickdummy unter [`prototype/felder/`](../prototype/felder/README.md). In Feldern unter 330 px wandern Raster-Popup und Vergrößern ins ⋯-Menü: Vorschlag aus dem Clickdummy, im Plan aufgenommen, vom Nutzer nicht ausdrücklich bestätigt; wird gebaut, Rückmeldung in der Prüfung.
- 2026-12-09, beim Clickdummy entschieden: äußerer Rand an allen vier Seiten; zweizeilige Kopfzeile mit Ticket statt einer Zeile von 32 px; keine Grenze für die Zahl der Felder (Nachbarn geben Platz ab, dann rollt der Hauptbereich). Das löst die Regel „ohne Platz keine Randzone“ aus Q5 ab.
- 2026-12-09, Umsetzung (app-rahmen/38): alle Kriterien außer „Von Hand“ und „`npm run check` grün“ gebaut und geprüft. Darum bleibt das Ticket in seiner Spalte.
  - **Fehlt: Von Hand, acht Terminal-Felder mit WebGL.** Das konnte der Agent nicht prüfen: Er hat keinen Bildschirm und keine echte GPU, und die E2E laufen gegen ein falsches `claude`. Zu prüfen: acht Felder mit laufenden Sessions (Strg+Umschalt+D/U, dann „Session wählen“), ob ein Terminal sein Bild verliert oder sauber auf den DOM-Renderer zurückfällt.
  - **`npm run check` nicht grün, aber nicht durch diese Änderung.** Typecheck, Lint und Quality laufen grün. Der Testschritt scheitert an Fehlern, die es vorher schon gab: `tests/unit/main/adapters/node-files/conformance.test.ts` (writeText nennt den Grund: Ordner fehlt) und `tests/unit/main/adapters/chokidar/file-watcher.test.ts` (meldet rescan, wenn ein anderer Ordner an die Stelle der Wurzel umbenannt wird). Manchmal scheitern auch `tests/lint/speicher-der-oberflaeche.test.ts` (localStorage.getItem) und `tests/lint/oberflaeche-links.test.ts` (Zeitüberschreitung). `npm run quality` und `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` laufen grün, ohne neue Befunde.
  - **E2E**, voller Lauf mit dem falschen `claude`: 109 bestanden, 3 gescheitert.
    - `:2142` („weniger Bewegung“) scheitert schon vorher.
    - „tippt /rename … aus Kopfzeile und Kachel“ ist behoben, allein erneut grün.
    - „verschiebt den Teiler bis zur Mindestbreite von 240 px“ ist allein und im eigenen Block grün. Unter Last ist er wackelig: Das Ziehen am Teiler kam einmal nicht an.
  - **Abweichung, Darstellung:** Die Felder liegen flach und absolut gesetzt in einer Fläche. `arrange()` in `split-view.ts` rechnet ihre Lage rekursiv aus dem Baum, statt verschachtelter Flex-Boxen. So bleibt jedes Feld beim Teilen und Schließen eingehängt: Terminal, Editor und ungespeicherter Text ziehen nicht um, und `editing.carry` entfällt. Die Mindestgrößen setzt der Löser durch: Erst geben die Nachbarn ab, dann wächst die Fläche, und der Hauptbereich rollt.
  - **Abweichung, Vorschau beim Ziehen:** Sie zeigt das künftige Feld als Fläche über dem Feld oder am äußeren Rand. Das Modell ändert sich erst beim Loslassen, so wie im Clickdummy.
  - **Grenzen:**
    - „Mit Rückfrage im Terminal starten“ aus einem leeren Feld nutzt die Startansicht im Vollbild wie bisher, nicht das leere Feld.
    - Die Kopfzeile einer Datei behält ihr ⋯ aus dem Explorer. Raster-Popup und ⋯ wandern dort unter 330 px nicht um, nur bei Sessions. Vergrößern kommt mit 42.
    - Umbenennen und Beenden stehen jetzt im ⋯-Menü der Kopfzeile, wie im Plan.
    - Die Kürzel stehen im ⋯-Menü statt im Tooltip des Knopfes „Daneben“.
