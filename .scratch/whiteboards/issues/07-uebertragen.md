# 07: Whiteboards kopieren und verschieben

**What to build:** Ein Whiteboard im Kachelmenü von „Persönlich“ nach „Projekt“ oder umgekehrt übertragen und dabei Zielname und Gruppe wählen.

**Type:** task

**Blocked by:** 04, 06, whiteboard-canvas/02

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 7, 8, 15, 16.

## Abnahmekriterien

- [ ] Beide Richtungen zeigen Ausgangsbereich, Zielbereich und die Gruppen des Ziels. Verschieben macht das Entfernen am Ursprung vor Bestätigung sichtbar.
- [ ] Eine Kopie ist unabhängig bearbeitbar. Die Quelle bleibt mit ihrer Priorisierung erhalten.
- [ ] Abbruch und Namenskonflikte überschreiben oder entfernen nichts. Ein neuer Name kann im selben Dialog eingegeben werden.
- [ ] Verschieben entfernt die Quelle erst nach erfolgreichem Schreiben und Prüfen des Ziels. Bei fehlgeschlagenem Entfernen sind beide Stände auffindbar.
- [ ] Externe Änderungen, offene Entwürfe und relative Dateiverweise sind vor Übertragung geprüft. Referenzierte private Dateien gelangen nicht automatisch ins Projekt.
- [ ] Im Ziel gültige relative Bezüge erhalten und auf dieselbe Quelle umrechnen. Sonst vor Bestätigung in der Vorschau einen neutralen Platzhalter zeigen. Keine privaten Pfade, Dateien, Chats oder Freigaben übertragen. Das Ziel öffnet ohne Pin.

## Comments

[Projekt nach Persönlich](../prototype/bibliothek/clickdummy.html#copy) · [Persönlich nach Projekt](../prototype/bibliothek/clickdummy.html#personal&move)

15.12.2026 · Übergabe an den Autopilot. Übertragung mit Zielprüfung und Konfliktschutz.
