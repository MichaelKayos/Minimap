---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 107: Verborgener Tab, der dich braucht, hinterlässt ein Zeichen

**What to build:** Ein Tab mit „braucht dich“, der aus dem Bild gerollt ist, zeigt sich an „Alle Tabs“, etwa mit einem bernsteinfarbenen Punkt und Wort im Tooltip.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offener P2 aus der Prüfung von 97 und 99. Form vor dem Bau klären. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Rollt ein Tab mit „braucht dich“ aus dem Bild, trägt „Alle Tabs“ ein Zeichen und nennt den Zustand als Wort
  - Prüfung: standard · Komponententest · studio
- [ ] Steht er wieder im Bild oder ist erledigt, verschwindet das Zeichen
  - Prüfung: standard · Komponententest · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
