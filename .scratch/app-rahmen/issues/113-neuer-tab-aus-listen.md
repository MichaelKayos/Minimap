---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 113: Mod- und Mittelklick öffnen auch aus Listen einen neuen Tab

**What to build:** Die Session-Tabelle und die Listen der Seitenleiste (Workspaces, Inbox, Monitor) öffnen mit Mod+Klick oder Mittelklick einen neuen Tab, wie der Explorer und der Sessionbaum.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offener P2 aus der Prüfung von 92. Im Explorer bleibt Mod+Klick Auswahl, dort nur Mittelklick. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Mod+Klick und Mittelklick in jeder dieser Listen öffnen den Eintrag in einem neuen Tab, Klick wie bisher
  - Prüfung: standard · Komponententest · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
