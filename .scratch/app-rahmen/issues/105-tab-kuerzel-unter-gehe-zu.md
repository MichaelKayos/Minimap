---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 105: Mod+1 bis 8 einzeln unter „Gehe zu“

**What to build:** „Gehe zu“ und die Übersicht der Tastenkürzel nennen die Befehle „Tab 1“ bis „Tab 8“ einzeln, nicht nur „Letzter Tab“.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offen aus 98 (Kriterium „Alle Befehle stehen unter Gehe zu“). Die Befehle liegen in `frame/tab-keys.ts`. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] „Gehe zu“ listet „Tab 1“ bis „Tab 8“ mit ihrem Kürzel; ein Befehl ohne passenden Tab tut nichts
  - Prüfung: standard · Komponententest · studio
- [ ] `docs/user-flows.md` nennt die Kürzel
  - Prüfung: standard · Vergleich des Inhalts · manual

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
