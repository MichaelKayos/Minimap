# 07: Vorlagen in laufende Boards einfügen und teilen

**What to build:** Vorlagen auf einem gefüllten Board anwenden und ohne private oder projektspezifische Daten austauschen.

**Type:** task

**Blocked by:** 02, 04

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 2, 8, 9, 11.

## Abnahmekriterien

- [ ] Die Vorschau zeigt die neu hinzukommenden Elemente und Platzhalter. Abbruch verändert nichts. Einfügen erhält bestehende Inhalte, Verbindungen und die laufende Arbeit.
- [ ] Export und Import übernehmen nur zulässige Struktur, Gestaltung, neutrale Beispieltexte und Rollenplätze. Projektinhalte, Quellen, Sitzungsdaten, Actor-Gedächtnis, Schlüssel und Freigaben bleiben ausgeschlossen.
- [ ] Beim Import müssen konkrete Bezüge neu gewählt werden. Eine Vorlage startet weder eine Sitzung noch eine Modellanfrage. Einfügen ist rückgängig zu machen.
- [ ] Einfügen erzeugt neue IDs rechts neben vorhandenen Elementen und erhält die internen Verbindungen. Ein Importtest mit unzulässigen Metadaten belegt den Ausschluss privater Inhalte.

## Comments

[Abgleich mit dem Produktstudio](../../whiteboard-canvas/specs/produktstudio.md)

15.12.2026 · Übergabe an den Autopilot. Neutrale Struktur einfügen und austauschen.
