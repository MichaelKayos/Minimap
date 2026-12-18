# 21: Größe an acht Griffen ändern

**What to build:** Die vorhandene Größenänderung am ausgewählten Canvas-Knoten mit vier Eck- und vier Seitengriffen bedienen. Die runden Anschlüsse bleiben unterscheidbar und erreichbar.

**Type:** task

**Blocked by:** 19, 20

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 19, 21.

## Abnahmekriterien

- [ ] Oben und unten ändern nur die Höhe, links und rechts nur die Breite. An jeder Ecke ändern sich beide Maße. Die gegenüberliegende Seite oder Ecke bleibt stehen.
- [ ] Die Trefferflächen sind bei mehreren Zoomstufen erreichbar. Beim Ziehen bleiben Verbindungen am Element und Breite und Höhe erscheinen als Zahlen.
- [ ] Mindestmaße verhindern ein Umklappen. Umschalt an einer Ecke erhält das Verhältnis. Hilfslinien und Einrasten gelten auch an den Griffen. Alt erlaubt freies Ziehen.
- [ ] Escape verwirft die laufende Bewegung. Rückgängig stellt alle Maße und die Position in einem Schritt wieder her. Über „Größe ändern“ sind Zahlenwerte ohne Ziehen erreichbar.
- [ ] Die Aktion verändert keine verknüpfte Quelle. Die Griffe lösen keine Gruppenbewegung oder Skalierung von Inhalten aus. Die erweiterten Rahmenaktionen folgen in 09.
- [ ] Ziehen an den Griffen eines Rahmens verändert ausschließlich dessen Begrenzung.

## Comments

[Bedienbeispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Bestehende Komponente](../../../src/renderer/src/components/canvas/CanvasNode.vue)

15.12.2026 · Übergabe an den Autopilot. Acht Griffe und numerische Maße.
