# 21: Größe an acht Griffen ändern

**What to build:** Die vorhandene Größenänderung am ausgewählten Canvas-Knoten mit vier Eck- und vier Seitengriffen bedienen. Die runden Anschlüsse bleiben unterscheidbar und erreichbar.

**Type:** task

**Blocked by:** 19, 20

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 19, 21.

Pull Request: [Kachelaktionen, Vorlagen ordnen und Bedienung im Editor](../../whiteboards/specs/bibliothek-und-editor.md)

## Abnahmekriterien

- [ ] Oben und unten ändern nur die Höhe, links und rechts nur die Breite. An jeder Ecke ändern sich beide Maße. Die gegenüberliegende Seite oder Ecke bleibt stehen.
  - Prüfung: standard · Je Griff Position und Maße in der Datei; Gegenseite unverändert · manual
- [ ] Die Trefferflächen sind bei mehreren Zoomstufen erreichbar. Beim Ziehen bleiben Verbindungen am Element und Breite und Höhe erscheinen als Zahlen.
  - Prüfung: standard · Alle Griffe bei Zoom 50, 100 und 200 Prozent getroffen; Kanten folgen, Zahlen sichtbar · manual
- [ ] Mindestmaße verhindern ein Umklappen. Umschalt an einer Ecke erhält das Verhältnis. Hilfslinien und Einrasten gelten auch an den Griffen. Alt erlaubt freies Ziehen.
  - Prüfung: standard · Mindestmaß hält; Umschalt erhält das Verhältnis; Einrasten am Griff, mit Alt frei · manual
- [ ] Escape verwirft die laufende Bewegung. Rückgängig stellt alle Maße und die Position in einem Schritt wieder her. Über „Größe ändern“ sind Zahlenwerte ohne Ziehen erreichbar.
  - Prüfung: review · Escape schreibt nichts; ein Rückgängig stellt Maße und Position her; Zahlen per Tastatur · manual
- [ ] Die Aktion verändert keine verknüpfte Quelle. Die Griffe lösen keine Gruppenbewegung oder Skalierung von Inhalten aus. Die erweiterten Rahmenaktionen folgen in 09.
  - Prüfung: standard · Quelldatei und Inhalte einer Gruppe unverändert · manual
- [ ] Ziehen an den Griffen eines Rahmens verändert ausschließlich dessen Begrenzung.
  - Prüfung: standard · Nur der Rahmen in der Datei geändert · manual

## Comments

[Bedienbeispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#bedienung) · [Bestehende Komponente](../../../src/renderer/src/components/canvas/CanvasNode.vue)

15.12.2026 · Übergabe an den Autopilot. Acht Griffe und numerische Maße.
