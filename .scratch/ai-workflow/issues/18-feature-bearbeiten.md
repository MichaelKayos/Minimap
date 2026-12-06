# 18: Feature bearbeiten

**What to build:** Im Board eines Features öffnet **Bearbeiten** einen Dialog mit Name und Beschreibung. Gespeichert wird in `spec.md`; der Ordner bleibt, wie er ist. Siehe [Spezifikation](../spec.md).

**Blocked by:** 03, 06

**Status:** resolved

## Abnahmekriterien

- [x] **Bearbeiten** im Kopf des Boards öffnet einen Dialog, vorbelegt mit Name und Beschreibung des Features.
- [x] Speichern schreibt Name und Beschreibung ins Frontmatter von `spec.md`. Überschrift und erster Absatz ändern sich mit, solange sie noch den alten Stand zeigen; eigener Text bleibt. Eine geleerte Beschreibung entfällt. Fehlt `spec.md`, entsteht sie.
- [x] Board und Übersicht zeigen gleich den neuen Namen; der Ordner und damit Tickets, Sessions und Verweise bleiben gültig.
- [x] Hat sich `spec.md` seit dem Lesen geändert, bleibt sie, wie sie ist. Der Dialog sagt es und behält die Eingaben; erneutes Speichern übernimmt sie in den neuen Stand.

## Comments

- Den Ordner umzubenennen ist bewusst nicht Teil davon: Pfade in Tickets, Session-Verknüpfungen und Links zeigen darauf.
- Unveränderte Felder im Frontmatter bleiben, wie sie geschrieben stehen.
- Auch ein eingestelltes Feature lässt sich bearbeiten: Name und Beschreibung sind keine neue Arbeit.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (spec.md aus „Neues Feature“, alte spec.md mit eigenem Text, geleerte Beschreibung, parallele Änderung, fehlende spec.md) und E2E `Workflow-Board (ai-workflow/09)` in der Stufe `fake`. Nicht unter Windows und macOS geprüft (siehe 09).
