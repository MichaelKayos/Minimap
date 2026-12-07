# 18: Feature bearbeiten

**Früher:** `ai-workflow/18`

**What to build:** Im Board eines Features öffnet **Bearbeiten** einen Dialog mit Name und Beschreibung. Gespeichert wird in `spec.md`; der Ordner bleibt, wie er ist. Im selben Dialog liegen **Feature einstellen** und **Wiederbeleben** (Ticket 16). Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 03, 06

**Status:** resolved

## Abnahmekriterien

- [x] **Bearbeiten** im Kopf des Boards öffnet einen Dialog, vorbelegt mit Name und Beschreibung des Features.
- [x] Speichern schreibt Name und Beschreibung ins Frontmatter von `spec.md` (`title`, `description`). Die Beschreibung steht nur dort, nie im Text; die Überschrift ändert sich mit, solange sie noch den alten Namen zeigt. Eigener Text bleibt. Eine geleerte Beschreibung entfällt. Fehlt `spec.md`, entsteht sie.
- [x] Gelesen wird die Beschreibung nur aus `description` im Frontmatter. „Neues Feature“ schreibt sie nur dorthin.
- [x] **Feature einstellen** und **Wiederbeleben** sind Aktionen dieses Dialogs, nicht Knöpfe im Board.
- [x] Board und Übersicht zeigen gleich den neuen Namen; der Ordner und damit Tickets, Sessions und Verweise bleiben gültig.
- [x] Hat sich `spec.md` seit dem Lesen geändert, bleibt sie, wie sie ist. Der Dialog sagt es und behält die Eingaben; erneutes Speichern übernimmt sie in den neuen Stand.

## Comments

- Den Ordner umzubenennen ist bewusst nicht Teil davon: Pfade in Tickets, Session-Verknüpfungen und Links zeigen darauf.
- Unveränderte Felder im Frontmatter bleiben, wie sie geschrieben stehen.
- Bewusst ohne Rückwärtskompatibilität (Wunsch des Nutzers): Eine `spec.md` ohne `description` im Frontmatter zeigt keine Beschreibung mehr, auch wenn ihr erster Absatz eine war. Das betrifft die Specs dieses Repos unter `.scratch/`, die kein Frontmatter haben.
- Auch ein eingestelltes Feature lässt sich bearbeiten: Name und Beschreibung sind keine neue Arbeit.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (spec.md aus „Neues Feature“, alte spec.md mit eigenem Text, geleerte Beschreibung, parallele Änderung, fehlende spec.md) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake`. Nicht unter Windows und macOS geprüft (siehe 09).
