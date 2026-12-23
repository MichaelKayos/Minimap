# 61: Orchestrator-Aufträge aus verifizierten Beispielen erzeugen

**What to build:** Ergänze die bestehende Übergabe um kanonische Eingabe, Soll-Ergebnis, zulässige Wirkungen, Quellrevisionen und reproduzierbaren Prüfweg.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 41, 58, 60

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Gleiche Fachdaten erzeugen denselben maschinenlesbaren Auftrag unabhängig von Sprache und Layout.
  - Prüfung: critical · Deutsch und Englisch ergeben identische fachliche Daten · manual
- [ ] Eine fehlende Entscheidung, ein veralteter Nachweis oder eine unbekannte Abhängigkeit verhindert die Freigabe mit Grund.
  - Prüfung: critical · Eine fehlende Bestätigung verhindert die Übergabe · manual
- [ ] Ein Agent kann den 95/64-Fall aus dem Auftrag wiederholen. Die Erzeugung startet keine Session.
  - Prüfung: review · Der Auftrag enthält die beiden Punktwerte und die erwartete Trefferzeile · manual

## Comments

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
