# 13: Bestätigten Merge lokal ausführen

**What to build:** Die Merge-Entscheidung als ADR festhalten und den Git-Port für Squash und Merge-Commit erweitern.

**Type:** task

**Blocked by:** 11, 12

**Status:** needs-triage

## Abnahmekriterien

- [ ] Vorschau nennt beide Branches, Commit-IDs, Strategie und Auswirkungen. Squash ist vorausgewählt. Abbruch ändert Git nicht.
- [ ] Konflikte, laufende Schreiber, unsichere Zielzustände oder geänderte Spitzen verhindern die Ausführung. Prüfungen erfolgen erneut unter Reservierung.
- [ ] Beide Strategien sind in temporären Repositories geprüft. Bei verlorenem Ergebnis wird der Git-Stand abgeglichen und der Merge nie blind wiederholt.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).
