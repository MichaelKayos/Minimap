---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 111: Entferntes in verborgenen Tabs sofort in die Bibliothek

**What to build:** Wird in einem verborgenen Workspace-Tab eine Datei gelöscht oder eine Shell beendet, erfährt der gespeicherte Workspace das erst bei der nächsten Änderung in diesem Tab.

**Type:** bug

**Status:** needs-triage

## Was passiert

Wird in einem verborgenen Workspace-Tab eine Datei gelöscht oder eine Shell beendet, erfährt der gespeicherte Workspace das erst bei der nächsten Änderung in diesem Tab.

## Was passieren sollte

Der gespeicherte Workspace sieht das Entfernte sofort.

## Ausgangslage

Offener P2 aus der Prüfung: `refreshHidden` in `stores/view-tabs.ts` ändert die verborgenen Tabs, die Bibliothek erfährt es später. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Ein Test löscht eine Datei, die nur ein verborgener gespeicherter Tab hält, und prüft die Bibliothek gleich danach
  - Prüfung: standard · Unit-Test · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
