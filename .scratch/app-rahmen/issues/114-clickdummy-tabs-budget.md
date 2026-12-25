---
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 114: Clickdummy der Tabs im Größenbudget

**What to build:** `npm run clickdummy:build -- app-rahmen/tabs` liegt mit 5,5 MB über dem Budget von 4 MB; der Clickdummy wird kleiner oder das Budget begründet angehoben.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Offener Punkt aus der Prüfung, 2026-12-23 gemessen. Plan: [Tabs im Hauptbereich](../specs/tabs.md).

## Abnahmekriterien

- [ ] Der Bau des Clickdummys bleibt im Budget, oder die Anhebung steht mit Grund in der Doku des Budgets
  - Prüfung: standard · Bau des Clickdummys · studio

## Comments

- 2026-12-23: Angelegt aus den offenen Punkten von PR #277 (Tickets 91–100).
