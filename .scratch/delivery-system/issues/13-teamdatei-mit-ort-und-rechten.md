# 13: Teamdatei mit Ort und Anbieter

**What to build:** Die Teamdatei sagt je Rolle, wo und mit welchem Anbieter sie läuft.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F3

**Anforderungen:** A3, A13

**Wo:** `.claude/skills/product-team/` (`team.json`, `team.mjs`, Aufträge).

**Ort:** Neben „hier“, „cloud“ und „prompt“ gibt es „minimap“ für eine lokale Session, dazu den Anbieter als eigene Angabe.

Was das Team selbst mergen und schließen darf, ist Ticket 19.

**Grenzen:** Ändert keine laufenden Teams.

## Abnahmekriterien

- [ ] Ohne die neuen Angaben entsteht genau das Team von heute.
  - Prüfung: critical · Vergleich der erzeugten Aufträge · manual
- [ ] Ein unbekannter Ort oder Anbieter wird abgelehnt.
  - Prüfung: standard · Test · manual
- [ ] Eine lokale Rolle bekommt ihren Startprompt mit Ort und Anbieter, bis Minimap sie selbst starten kann (15).
  - Prüfung: standard · Test · manual

## Comments
