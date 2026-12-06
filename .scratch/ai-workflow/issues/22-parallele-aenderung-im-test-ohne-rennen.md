# 22: Parallele Änderung im Test ohne Rennen

**What to build:** Der E2E-Fall „liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen“ prüft den Hinweis „inzwischen geändert“ auf jeder Plattform zuverlässig. Heute hängt er davon ab, dass der Dateiwächter die Änderung von außen noch nicht gemeldet hat. Siehe [Spezifikation](../spec.md) und [Abnahmeticket](09-integrierte-abloeufe-pruefen.md).

**Type:** task

**Blocked by:** 09

**Status:** needs-triage

## Abnahmekriterien

- [ ] Der Fall erzeugt den Konflikt so, dass das Board beim Schreiben sicher noch den alten Hash kennt. Der Dateiwächter darf nicht schneller sein können als der Klick.
- [ ] Der Fall prüft weiterhin, dass Minimap bei einem Konflikt nichts schreibt, den Hinweis zeigt und die Änderung mit **Änderung erneut anwenden** schreibt, ohne die Änderung von außen zu verlieren.
- [ ] Der Block `Workflow-Board (ai-workflow/09)` läuft unter Windows mindestens fünfmal hintereinander grün, einzeln und im Gesamtlauf der Stufe `fake`.

## Comments

- Befund aus Ticket 09 (6. Dezember 2026, Windows 11, Stand `4de2cf6`): Der Fall scheiterte in vier von fünf Einzelläufen und im Gesamtlauf an `tests/e2e/minimap.e2e.mjs:821`. Der Test schreibt die Datei von außen und klickt sofort ein Kriterium an. Unter Windows meldet der Wächter die Änderung meist vorher. Das Board kennt dann den neuen Hash und schreibt das Kriterium regulär, deshalb kommt kein Hinweis. Daten gehen dabei nicht verloren: Der Hauptprozess schreibt nur, wenn die Datei den Hash hat, den das Board kennt (`src/main/workflow/write.ts`).
- Mögliche Wege, noch nicht entschieden: den Wächter im Testbuild für die Dauer des Falls anhalten, oder die Datei im Hauptprozess zwischen Lesen und Ersetzen ändern, etwa über einen Testhaken in den Ersatzteilen unter `tests/fakes/`.
- Auch unter macOS in CI (6. Dezember 2026, Stand `29ff3e6`, Lauf `47697301788`): derselbe Fall scheiterte einmal an `tests/e2e/minimap.e2e.mjs:835` (Zeile nach den Änderungen seit `4de2cf6`), der Hinweis „inzwischen geändert“ kam nicht. Die anderen 121 Fälle waren grün. Das Rennen betrifft also nicht nur Windows.
