---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 104: Gemerkte Seiten beim Wiederherstellen prüfen

**What to build:** Nach dem Neustart kommt das Board eines gelöschten Features als Tab zurück, weil gemerkte Seiten beim Wiederherstellen nicht geprüft werden.

**Type:** bug

**Status:** needs-triage

## Was passiert

Nach dem Neustart kommt das Board eines gelöschten Features als Tab zurück, weil gemerkte Seiten beim Wiederherstellen nicht geprüft werden.

## Was passieren sollte

Eine Seite, deren Gegenstand fehlt, fällt beim Wiederherstellen weg wie eine fehlende Datei oder Session.

## Ausgangslage

Offen aus 95 (Kriterium „Fehlendes fällt weg“): Dateien und Sessions werden geprüft, gemerkte Seiten (`frame/tab-memory.ts`) nicht. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (Board eines gelöschten Features kommt zurück) und ist nach der Behebung grün
  - Prüfung: standard · Unit-Test · studio
- [ ] Ein Tab, dessen Inhalt ganz wegfällt, fällt mit weg; ein absichtlich leerer Tab bleibt
  - Prüfung: standard · Unit-Test · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
