# 16: Factory-Ansicht am Handy, nur lesend

**What to build:** Die Factory-Ansicht zeigt Fortschritt, Zustand der Rollen und was seit dem letzten Besuch gemergt und geschlossen wurde.

**Type:** task

**Blocked by:** 12, 14

**Status:** needs-triage

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F2, F3

**Anforderungen:** A8, A12, A13

Grundlage ist die Ausgabe aus 12. Die Ansicht liest nur; jede gekoppelte Kennung darf sie sehen.

## Abnahmekriterien

- [ ] Erledigt, in Arbeit und „wartet auf dich“ stehen mit Zeitpunkt und Verweis auf den Beleg da.
  - Prüfung: standard · Komponententest · manual
- [ ] Merges und Schließungen seit dem letzten Besuch stehen einzeln da, mit Grund.
  - Prüfung: standard · Komponententest · manual
- [ ] Ohne Verbindung steht der letzte Stand mit seinem Alter da.
  - Prüfung: standard · Test · manual
- [ ] Die Ansicht entspricht dem abgenommenen Clickdummy.
  - Prüfung: review · Vergleich · manual

## Comments
