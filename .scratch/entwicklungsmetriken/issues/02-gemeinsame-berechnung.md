# 02: Eine Berechnung für App und Skript

**What to build:** Die Berechnung der Metriken liegt in `src/shared/` und gilt für die App und `npm run metriken`; Workflow und Labels sind Eingaben statt fester Werte.

**Plan:** [Spezifikation](../spec.md), Entscheidungen 2, 4, 7 und 9, Festlegung „Eine Berechnung“

**Type:** task

**Status:** ready-for-agent

Skripte dürfen `.ts` aus `src/shared/` importieren (Vorbild `scripts/measure/measure-load.mjs`). Die Texte des Berichts bleiben beim Skript, die der App kommen in 06 aus dem Katalog.

## Abnahmekriterien

- [ ] Die reine Logik aus `scripts/lib/metriken.mjs` steht typisiert unter `src/shared/metrics/`, ohne Node und Vue; das Skript importiert sie, die alte Fassung ist weg.
  - Prüfung: standard · Suche findet nur eine Fassung, `npm run quality:change` grün · manual
- [ ] `npm run metriken` liefert für denselben Datensatz vor und nach dem Umzug dieselbe Ausgabe.
  - Prüfung: standard · Vergleich des JSON einer festen Fixture · manual
- [ ] Aktive und wartende Labels sind Eingaben; das Skript übergibt die bisherigen.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Jede Metrik liefert einen Wert, „kein Wert in dieser Woche“ oder „nicht gemessen“ mit einem Grund aus einer geschlossenen Menge (mindestens: braucht GitHub, keine Labels, kein Artefakt, keine Merge-Commits, keine Quelle).
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Die Tests aus `tests/unit/scripts/metriken.test.ts` gelten für das neue Modul weiter.
  - Prüfung: standard · Tests umgezogen und grün · manual

## Comments
