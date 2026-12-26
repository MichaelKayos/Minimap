# 63: Der Rechner bleibt wach, solange Remote Control läuft

**What to build:** Ein Schalter verhindert den Ruhezustand, solange Remote Control eingeschaltet ist.

**Type:** task

**Blocked by:** None

**Status:** needs-info: Der Nutzer entscheidet die Vorgabe (an oder aus, nur am Netz).

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 43

**Anforderungen:** A1

## Anlass

Markt- und Produktreview vom 25.12.2026: Schläft der Rechner ein, steht jeder Lauf, und vom Handy lässt er sich nicht wecken. Claude und Codex halten den Rechner dafür wach.

## Abnahmekriterien

- [ ] Eingeschaltet geht der Rechner nicht in den Ruhezustand, solange Remote Control läuft; danach gilt wieder die Einstellung des Systems.
  - Prüfung: review · Unit-Test mit Port und Probe am Gerät · manual
- [ ] Der Dialog nennt, dass ein zugeklappter Laptop trotzdem schlafen kann.
  - Prüfung: standard · Komponententest · manual

## Comments
