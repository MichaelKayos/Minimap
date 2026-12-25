# 13: Tickets und Blocker abgleichen

**What to build:** Verknüpfte Tickets vom Whiteboard bearbeiten und ihre Abhängigkeiten in beide Richtungen mit dem Backlog abgleichen.

**Type:** task

**Blocked by:** 12

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 10, 11, 36.

## Abnahmekriterien

- [ ] Titel, Beschreibung und Status folgen der Quelle. Änderungen am Board zeigen vor dem Schreiben alte und neue Werte und die betroffenen Tickets.
- [ ] „A blockiert B“ und „B hängt ab von A“ entsprechen demselben Eintrag bei B. Andere Beziehungstypen, fehlende Endpunkte und reine Textkarten lösen keine Blocker aus.
- [ ] Hinzufügen und Entfernen werden getrennt ausgewiesen. Abbruch, Konflikte und unvollständige Ausschnitte löschen keine fremden Abhängigkeiten.
- [ ] Selbstverweise, Duplikate und Zyklen werden geprüft. Der bestehende Schreibweg schützt vor veralteten Ständen und erhält Kommentare, Kriterien und Metadaten.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#backlog) · [Schreibweg](../../../src/main/workflow/write-ticket.ts)

15.12.2026 · Übergabe an den Autopilot. Abgleich mit Vorschau und Zyklentest.
