# 01: Release-Stand festlegen

**What to build:** Ein Stand ist als erstes Release bestimmt: SHA, Version, Changelog, unterstützte Plattformen und bekannte Einschränkungen, mit grünen Workflows am selben SHA.

**Type:** grilling

**Status:** needs-triage

## Abnahmekriterien

- [ ] Art des Releases (Preview, stabile lokale Version oder GA) ist entschieden und als ADR festgehalten.
- [ ] Version und Tag sind festgelegt; `package.json` trägt die Version.
- [ ] Ein Changelog nennt die ausgelieferten Funktionen und die bekannten Einschränkungen.
- [ ] Die Supportmatrix nennt je Plattform den Stand (unterstützt, experimentell) mit Grund.
- [ ] `checks.yml` und `electron-e2e.yml` sind am Release-SHA grün; offene kritische Fehler gibt es keine oder sie stehen begründet in den Einschränkungen.

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-ID R01 und Kapitel 8 (Go/No-Go). Vorschlag dort: Early Access mit eingefrorenem Umfang.
