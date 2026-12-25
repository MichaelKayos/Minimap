# 10: Schnellaktionen und Kontextmenü

**What to build:** Aktive Kacheln bieten Anheften, Bearbeiten und Duplizieren direkt an. Weitere Aktionen stehen im Kontextmenü der App.

**Type:** task

**Blocked by:** 05, 07, whiteboard-vorlagen/01

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 3, 8, 12, 16.

## Abnahmekriterien

- [ ] Der Pin ist ohne Hover erreichbar. Die Symbolknöpfe haben zugängliche Namen und öffnen beim Betätigen nicht versehentlich das Board. Duplizieren fragt nach Name und Gruppe.
- [ ] Auslassungspunkte, Rechtsklick und Umschalt+F10 öffnen dasselbe Menü innerhalb der Fenstergrenzen. Pfeiltasten navigieren, Escape schließt und gibt den Fokus zurück.
- [ ] Aktionen für Öffnen, Bearbeiten, Reihenfolge, Übertragung und Archiv sind gruppiert. Unmögliche Verschiebungen sind deaktiviert.
- [ ] Vorlagen und archivierte Boards zeigen ihre eigenen Aktionen. Lange Namen und Vorschauen überdecken die Knöpfe nicht.
- [ ] Das Archiv ist in der Seitenleiste für Projekt und Persönlich erreichbar. Ein archiviertes Board lässt sich dort öffnen und zurückholen.
- [ ] Das Archiv berücksichtigt den ausgewählten Bereich: Archivieren und Zurückholen im Projekt ändern Persönlich nicht und umgekehrt.

## Comments

[Kontextmenü](../prototype/bibliothek/clickdummy.html#menu) · [Bestehende Komponente](../../../src/renderer/src/components/ui/ContextMenu.vue)

15.12.2026 · Übergabe an den Autopilot. Kachelaktionen und Menügrenzen.

24.12.2026 · Das Kriterium zum Archiv in der Seitenleiste kommt aus [08](08-seitenleiste.md) (Entscheidung des Nutzers).

25.12.2026 · Das Kriterium zum Archiv je Bereich kommt aus [06](06-speicherbereiche.md) (Entscheidung des Nutzers).
