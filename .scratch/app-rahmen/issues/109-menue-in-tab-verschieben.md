---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 109: Menü „In Tab verschieben …“ mit Überschrift und Höhengrenze

**What to build:** Das Menü `MoveToTabMenu.vue` bekommt eine Überschrift und rollt bei vielen Tabs, statt über den Rand zu wachsen.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offener P2 aus der Prüfung von 100; das Menü nutzt das gemeinsame `ContextMenu`. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Mit zwanzig Tabs bleibt das Menü im Fenster und rollt; die Überschrift wird vom Screenreader gelesen
  - Prüfung: standard · Komponententest · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
