# 63: Parallele Änderung im Test ohne Rennen

**Früher:** `workflow-board/22`, davor `ai-workflow/22`

**What to build:** Der E2E-Fall „liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen“ prüft den Hinweis „inzwischen geändert“ auf jeder Plattform zuverlässig. Heute hängt er davon ab, dass der Dateiwächter die Änderung von außen noch nicht gemeldet hat. Siehe [Spezifikation](../../workflow-board/specs/ai-workflow.md) und [Abnahmeticket](../../workflow-board/issues/09-integrierte-abloeufe-pruefen.md).

**Type:** task

**Blocked by:** workflow-board/09

**Status:** needs-triage

## Abnahmekriterien

- [x] Der Fall erzeugt den Konflikt so, dass das Board beim Schreiben sicher noch den alten Hash kennt. Der Dateiwächter darf nicht schneller sein können als der Klick.
- [x] Der Fall prüft weiterhin, dass Minimap bei einem Konflikt nichts schreibt, den Hinweis zeigt und die Änderung mit **Änderung erneut anwenden** schreibt, ohne die Änderung von außen zu verlieren.
- [ ] Der Block `Workflow-Board (workflow-board/09)` läuft unter Windows mindestens fünfmal hintereinander grün, einzeln und im Gesamtlauf der Stufe `fake`.

## Comments

- Befund aus Ticket 09 (6. Dezember 2026, Windows 11, Stand `4de2cf6`): Der Fall scheiterte in vier von fünf Einzelläufen und im Gesamtlauf an `tests/e2e/minimap.e2e.mjs:821`. Der Test schreibt die Datei von außen und klickt sofort ein Kriterium an. Unter Windows meldet der Wächter die Änderung meist vorher. Das Board kennt dann den neuen Hash und schreibt das Kriterium regulär, deshalb kommt kein Hinweis. Daten gehen dabei nicht verloren: Der Hauptprozess schreibt nur, wenn die Datei den Hash hat, den das Board kennt (`src/main/workflow/write.ts`).
- Mögliche Wege, noch nicht entschieden: den Wächter im Testbuild für die Dauer des Falls anhalten, oder die Datei im Hauptprozess zwischen Lesen und Ersetzen ändern, etwa über einen Testhaken in den Ersatzteilen unter `tests/fakes/`.
- Auch unter macOS in CI (6. Dezember 2026, Stand `29ff3e6`, Lauf `47697301788`): derselbe Fall scheiterte einmal an `tests/e2e/minimap.e2e.mjs:835` (Zeile nach den Änderungen seit `4de2cf6`), der Hinweis „inzwischen geändert“ kam nicht. Die anderen 121 Fälle waren grün. Das Rennen betrifft also nicht nur Windows.
- Umgesetzt: Im E2E-Build hält `window.minimapHoldWorkflow(true)` neue Stände im Store an (`src/renderer/src/stores/workflow.ts`, nur mit `__MINIMAP_E2E__`; im App-Build fehlt der Haken). Der Test hält an, schreibt von außen, wartet 600 ms, länger als der Wächter sammelt (120 ms), und klickt dann. Das Board kennt so sicher den alten Hash. Danach lässt er los, und der letzte angehaltene Stand kommt nach. Ein Konflikt liefert das aktuelle Ticket ohnehin mit, darum schreibt **Änderung erneut anwenden** zum neuen Stand.
- Geprüft unter Linux: der Block fünfmal hintereinander grün. Gegenprobe ohne Anhalten: Der Fall scheitert mit der Wartezeit genau am Hinweis „inzwischen geändert“ wie in CI. Kriterium 3 (Windows, fünfmal einzeln und im Gesamtlauf) ist hier nicht prüfbar und bleibt offen; deshalb bleibt der Status.
