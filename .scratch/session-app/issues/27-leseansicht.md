# 27: Leseansicht

**What to build:** Sessions, die nicht in der App laufen (Ort *Terminal* oder *nirgends*), lassen sich als Chat lesen. Ihre Kacheln zeigen einen passenden Ersatz statt des Live-Terminals. [Spezifikation](../spec.md) Abschnitt 5.3 (Ersatz je Ort) und 5.6.

**Blocked by:** 22 (Status und Ort live)

**Status:** ready-for-agent

- [ ] Klick auf eine Kachel mit Ort *Terminal* oder *nirgends* öffnet die Leseansicht; ◀ und Esc führen zurück
- [ ] Verlauf als Chat, Nachrichten im Klartext; Werkzeug-Aufrufe und Subagents als eingeklappte Zeile mit Name
- [ ] Live aktualisiert; kein Eingabefeld
- [ ] Der JSONL-Leser liefert den Verlauf; neue Fälle bekommen Vitest-Tests mit echten Zeilen
- [ ] Kachel bei *nirgends*: letzte Zeilen aus dem Transkript als grauer Text
- [ ] Kachel bei *Terminal*: Hinweis „Im Terminal `/bg` tippen, dann erscheint sie hier live.“
- [ ] Platz für die Knöpfe „Übernehmen“ (Ticket 29) und „Fortsetzen“ (Ticket 28)
