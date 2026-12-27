---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 110: Verlauf des Quell-Tabs nach dem Verschieben eines Felds

**What to build:** Nach dem Verschieben eines Felds in einen anderen Tab führt Zurück im Quell-Tab auf eine Ansicht, deren Inhalt fortgezogen ist.

**Type:** bug

**Status:** needs-triage

## Was passiert

Nach dem Verschieben eines Felds in einen anderen Tab führt Zurück im Quell-Tab auf eine Ansicht, deren Inhalt fortgezogen ist.

## Was passieren sollte

Zurück im Quell-Tab überspringt oder bereinigt Einträge, deren Inhalt jetzt in einem anderen Tab wohnt.

## Ausgangslage

Offener P2 aus der Prüfung von 96 und 100 (`frame/tab-history.ts`, `frame/tab-move.ts`). Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Ein Test stellt den veralteten Verlauf nach und ist nach der Behebung grün
  - Prüfung: standard · Unit-Test · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
