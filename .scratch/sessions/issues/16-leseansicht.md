# 16: Leseansicht

**Früher:** `session-app/27`

**What to build:** Sessions, die nicht in der App laufen (Ort *Terminal* oder *nirgends*), lassen sich als Chat lesen. Ihre Kacheln zeigen einen passenden Ersatz statt des Live-Terminals. [Spezifikation](../specs/session-app.md) Abschnitt 5.3 (Ersatz je Ort) und 5.6.

**Blocked by:** 11 (Status und Ort live)

**Status:** resolved

- [x] Klick auf eine Kachel mit Ort *Terminal* oder *nirgends* öffnet die Leseansicht; ◀ und Esc führen zurück
- [x] Verlauf als Chat, Nachrichten im Klartext; Werkzeug-Aufrufe und Subagents als eingeklappte Zeile mit Name
- [x] Live aktualisiert; kein Eingabefeld
- [x] Der JSONL-Leser liefert den Verlauf; neue Fälle bekommen Vitest-Tests mit echten Zeilen
- [x] Kachel bei *nirgends*: letzte Zeilen aus dem Transkript als grauer Text
  > **Überholt durch [Beendete Sessions hinter einem Button verstecken](25-beendete-sessions-hinter-button-verstecken.md):** Beendete Sessions stehen nicht mehr im Raster, sondern hinter dem Button „Beendet (N)“.
- [x] Kachel bei *Terminal*: Hinweis „Im Terminal `/bg` tippen, dann erscheint sie hier live.“
- [x] Platz für die Knöpfe „Übernehmen“ (Ticket 29) und „Fortsetzen“ (Ticket 28)

## Comments

### Beim Abschluss nachgetragen (2026-12-01)

- Zum Abschluss ist kein Bericht aus dem Bau herangezogen worden. Abgehakt nach Prüfung am heutigen Stand: Code, Unit-Tests und Ende-zu-Ende-Tests. Die Kachel-Ersatztexte sind nur im Code geprüft.

### Nachrichten als Markdown (2026-12-02)

- „Nachrichten im Klartext“ ist überholt durch [Leseansicht rendert Nachrichten als Markdown](26-leseansicht-rendert-markdown.md): Nachrichten beider Seiten erscheinen jetzt als Markdown.
