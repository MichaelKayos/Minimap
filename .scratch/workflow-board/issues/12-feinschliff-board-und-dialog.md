# 12: Feinschliff an Board und Dialog „Neue Session“

**Früher:** `ai-workflow/12`

**What to build:** Kleinere Korrekturen nach dem ersten Ausprobieren und einem Review. Siehe [Clickdummy](../prototype/ai-workflow/clickdummy.html).

**Blocked by:** 03, 06, 08

**Status:** resolved

## Abnahmekriterien

- [x] Der Hinweis „Dieses Feature hat noch keine Tickets.“ ist eingerückt wie Kopf und Spalten des Boards.
- [x] Der Dialog „Neue Session“ ist 640 px breit und wird in schmalen Fenstern schmaler.
- [x] Scheitert das Speichern, zeigen Haken und Spaltenwahl im Ticket wieder den Stand der Datei.
- [x] Einstellungen lassen sich speichern, wenn der Basisordner noch fehlt. Das Feld zeigt das als Hinweis, nicht als Fehler.
- [x] Gleichzeitige Änderungen am selben Ticket gehen nicht verloren. „Änderung erneut anwenden“ trifft das richtige Kriterium und lässt fremde Referenzen stehen (siehe Ticket 06, Comments).

## Comments

- Die Ausrichtung ist per Bildschirmfoto aus der E2E geprüft, nicht per Test festgehalten.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
