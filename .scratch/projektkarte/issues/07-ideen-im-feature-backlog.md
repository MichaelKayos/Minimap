# 07: Ideen im Feature Backlog

**What to build:** „Neue Idee“ im Feature Backlog legt `.scratch/ideen/NN-slug.md` an; am Feature verknüpft ein Feld „Mit Idee verknüpfen“ eine oder mehrere Ideen über `ideas:` in seiner `spec.md`.

**Type:** task

**Plan:** Entscheidungen 12–14 der [Spec](../spec.md); ADR 0036.

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] „Neue Idee“ fragt Titel und Beschreibung, vergibt die nächste freie Nummer (`serially`) und schreibt die Datei über `files.update` mit `create`.
  - Prüfung: standard · zwei Ideen schnell hintereinander bekommen zwei Nummern · manual
- [ ] „Mit Idee verknüpfen“ schreibt `ideas:` mit `expect` auf den gelesenen Stand; eine Änderung von außen geht nicht verloren.
  - Prüfung: standard · gleichzeitige Änderung von außen · manual
- [ ] Eine Idee lässt sich als *verworfen* markieren und wieder öffnen.
  - Prüfung: standard · Status in der Datei · manual
- [ ] Texte im Katalog (de, en), keine erklärenden Sätze.
  - Prüfung: standard · Katalogtest · manual

## Comments

- 2026-12-20: Aus dem Grilling (Entscheidung 14).
- 2026-12-20: Übergabe an den Autopilot.
