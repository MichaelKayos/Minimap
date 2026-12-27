# 22: Freier Markdown-Text

**What to build:** Textknoten als freistehende Markdown-Absätze und Überschriften darstellen. Die Schnellbearbeitung unterstützt grundlegende Formatierung.

**Type:** task

**Blocked by:** 19, 21

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 15, 22, 27.

## Abnahmekriterien

- [ ] Text hat keine Kopfzeile und startet ohne Hintergrund oder Rahmen. Beides lässt sich unabhängig über „Rahmen und Hintergrund“ aktivieren, einfärben und wieder entfernen. Der Markdown-Inhalt bleibt erhalten.
- [ ] Absätze, Überschriften, Hervorhebungen, Listen und Inline-Code nutzen die vorhandene sichere Markdown-Darstellung.
- [ ] Die Leiste bietet Absatz, Überschrift, Fett, Kursiv, Farbe und Ausrichtung. Formatieren einer markierten Passage erhält den restlichen Inhalt.
- [ ] Doppelklick oder F2 öffnet die Quelle. Nach Bearbeitung bleiben Größe, Anschlüsse und Rückgängig konsistent. Die Vorschau zeigt keine Markdown-Steuerzeichen als Kartentitel.

## Comments

[Beispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#text) · [Bestehende Markdown-Darstellung](../../../src/renderer/src/components/canvas/CanvasTextBody.vue)

15.12.2026 · Übergabe an den Autopilot. Sichere Markdown-Darstellung und Gestaltung.
