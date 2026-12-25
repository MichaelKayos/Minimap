---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 115: Zwei Fenster: Session geht ins andere Fenster, geprüft

**What to build:** Mit zwei Fenstern desselben Ordners geht eine Session, die im anderen Fenster offen ist, dorthin (`showElsewhere`); das ist über Unit-Tests hinaus in der App belegt.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offen aus 94 (Kriterium „zwei Fenster“): die E2E-Umgebung fährt kein zweites Fenster. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] In der App mit zwei Fenstern: Öffnen der Session im ersten holt das zweite nach vorn, kein zweiter Prozess
  - Prüfung: critical · Probe in der App · manual

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
