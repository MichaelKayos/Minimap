---
stage: verify
---
# 78: Agent schlägt einen Autopiloten vor

**What to build:** Ein Agent liest den Ereigniskatalog und legt einen vollständigen Autopiloten als Vorschlag an.

**Type:** task

**Blocked by:** 76

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Der Agent kann Ereignisse, Vorlagen und Autopiloten lesen und einen Vorschlag anlegen, ändern und zurückziehen.
  - Prüfung: standard · Katalogtest · manual
- [x] Es gibt keine Operation zum Einschalten oder zum Erweitern von Rechten.
  - Prüfung: review · Katalogtest · manual
- [x] Der Vorschlag zeigt in der Ansicht den Namen des Agenten und wirkt erst nach „Einschalten“.
  - Prüfung: standard · Komponententest · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

24.12.2026 · Gebaut: vier Operationen `autopilots.*`, Vorschlag in der Ansicht mit „Prüfen“ und „Verwerfen“, eingeschaltet wird nur im Dialog. Offen: CI, Blick in der echten App und mit einem echten Agenten, Review.

25.12.2026 · Fertig zur Prüfung. Belegt durch Tests und die Journey `vorschlag-einschalten.e2e.mjs`: Ein fremder MCP-Client schlägt vor, ein Mensch schaltet ein. Mit einem echten Agenten ist der Vorschlag nicht probiert, weil Claude Code auf diesem Rechner zurzeit nicht nutzbar ist. Vorschlagen lassen sich nur Auslöser durch Ereignisse. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
