---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 108: „Alle Tabs“ sucht auch in den Inhalten

**What to build:** Die Suche in „Alle Tabs“ findet einen Tab auch über die Sessions und Dateien in seinen Feldern, nicht nur über den Titel.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offener P2 aus der Prüfung von 99 (`TabAllList.vue`). Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Die Suche nach dem Namen einer Datei oder Session findet den Tab, der sie hält; die Zeile nennt den Treffer
  - Prüfung: standard · Komponententest · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
