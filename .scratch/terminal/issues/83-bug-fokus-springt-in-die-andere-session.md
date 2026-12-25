# 83: Bug: Nach „Umbenennen“ in der rechten Leiste landet der Fokus im Terminal der anderen Session

**What to build:** Steht rechts Session B und im Feld Session A, bekommt nach „Umbenennen“ zu B das Terminal von A die Tastatur; das Weitertippen geht damit in die falsche Session.

**Type:** bug

**Status:** needs-triage

## Was passiert

Die Tastatur liegt im Terminal von B in der rechten Leiste. „Umbenennen“ zu B öffnet und schließt sich, danach liegt der Fokus im Terminal von A im Feld.

## Was passieren sollte

Der Fokus kehrt in das Terminal von B zurück, aus dem der Dialog geöffnet wurde.

## Schritte zum Nachstellen

1. Session A in einem Feld öffnen, Session B in der rechten Leiste.
2. In das Terminal von B klicken und „Umbenennen“ zu B öffnen.
3. Den Dialog mit Esc schließen und tippen.

## Abnahmekriterien

- [ ] Ein Test stellt den Sprung nach und scheitert vor der Änderung.
- [ ] Nach dem Schließen des Dialogs liegt der Fokus im Terminal, aus dem er geöffnet wurde, im Feld wie in der rechten Leiste.
- [ ] In der App zeigen die Schritte den Fehler nicht mehr.

## Comments

- 2026-12-25, Nebenbefund aus dem Review der Nacharbeit zu oberflaechen-architektur/03 und 74 (Stand `3418c964c`), nur im Komponententest gesehen, nicht in der App; nach dem Review älter als dieser Merge. Einstieg: `src/renderer/src/composables/use-session-terminal-focus.ts` und `src/renderer/src/terminal/terminal-focus.ts`. Verwandt, aber eigener Fall: der Fokus auf ⋯ im Feld einer Shell (oberflaechen-architektur/74).
- 2026-12-25, Nummer von 74 auf 83 geändert (TICKET-12): terminal/74 ist seit `main` der Prozessbaum.
