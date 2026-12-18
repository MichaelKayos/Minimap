# 33: Terminal, Desktop und Browser als Rahmen

**What to build:** Die bestehende Rahmenpalette um visuelle Fensterleisten ergänzen und den Wechsel über Schnellleiste und Kontextmenü ermöglichen.

**Type:** task

**Blocked by:** 09, 10, 20

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 9, 21, 31.

## Abnahmekriterien

- [ ] Die Rahmenpalette bietet Standard, Terminal, Desktop und Browser mit Vorschau. Klicken und Platzieren, Ziehen auf die Zeichenfläche, Tastatur und Kontextmenü funktionieren. Bestehende Rahmen ohne Typ bleiben unverändert.
- [ ] Die Schnellleiste und das Kontextmenü wechseln den Rahmentyp. Titel, Maße, Position, Stil, Kinder, Verbindungen und Klappzustand bleiben erhalten. Rückgängig stellt den vorherigen Typ wieder her.
- [ ] Fensterleisten sind rein visuell. Ein Terminal führt keine Befehle aus. Ein Browser öffnet keine Adresse. Die Präsentation zeigt den gewählten Typ.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#rahmentypen)

15.12.2026 · Übergabe an den Autopilot. Visuelle Fensterrahmen und Typwechsel.
