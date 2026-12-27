---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 106: Feld auf einen Tab ziehen, als Journey

**What to build:** Eine E2E-Journey zieht ein Feld auf einen Tab, wartet die Verweildauer ab und legt es dort ab; Loslassen außerhalb nach der Verweildauer lässt nichts hängen.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offen aus 100 (Kriterium „Ziehen eines Felds auf einen Tab“): heute nur im Komponententest (`use-pane-tab-drop.ts`, 600 ms) und als Journey über das Menü. Unklar, ob `dragend` beim Loslassen außerhalb immer kommt; sonst bleibt der Zieh-Zustand stehen. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Die Journey zieht ein Feld auf einen Tab, der Tab kommt nach vorn, das Feld steht dort rechts neben dem aktiven
  - Prüfung: standard · E2E-Journey · studio
- [ ] Loslassen außerhalb der Leiste nach der Verweildauer: kein Feld verschoben, der nächste Zug geht normal
  - Prüfung: review · E2E oder Probe in der App · manual

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
