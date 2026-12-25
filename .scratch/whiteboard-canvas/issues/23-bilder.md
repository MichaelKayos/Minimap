# 23: Bilder ohne Kartenrahmen

**What to build:** Bildknoten direkt auf der Zeichenfläche darstellen und über die Auswahl bedienen.

**Type:** task

**Blocked by:** 04, 21

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 21, 22, 24.

## Abnahmekriterien

- [ ] Sichtbar ist das Bild mit seinen transparenten Bereichen. Titel, Statuszeile, Kartenhintergrund und Rand entfallen.
- [ ] Griffe und Verbindungen funktionieren. Das Bild bleibt beim Skalieren unverzerrt. Ersetzen erhält die verknüpften Kanten.
- [ ] Die Quelle bleibt zugänglich. Fehlende Bilder und fehlender Zugriff haben einen verständlichen Zustand. Private Bilder werden nie automatisch in ein Projekt kopiert.

## Comments

[Beispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#text) · [Bildquelle im Bestand](../../../src/renderer/src/components/canvas/CanvasFileBody.vue)

15.12.2026 · Übergabe an den Autopilot. Rahmenlose Bilder und Quellschutz.
