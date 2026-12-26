# 24: Monatsplanung mit offenem Zeitraum

**What to build:** Ergänze den Monatsreiter mit Wochen- und Tageszielen sowie noch ungebundenen Monatsvorhaben.

**Type:** task

**Blocked by:** 22

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q13, Q14, Q17, Q24.

Einstieg über #view=month, #view=month&empty, monthPlan. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Neues Todo im Monat erfordert keinen Tag. Über Wochen- und Tagesauswahl lässt sich das Original konkretisieren, ohne Kopien oder künstlichen Termin am Ersten.
- [ ] Montagsbeginn, angrenzende Monate, offene Mengen und Fokus stimmen mit Q13 überein. Schmale Zellen zeigen Zähler und ermöglichen Zugriff auf alle Einträge.
- [ ] Tests decken leeren Monat, Februar 2028, sechs Kalenderzeilen, Jahreswechsel und Vor-/Zurück-Navigation ab.
- [ ] „Noch ohne Woche“ enthält nur direkt dem Monat zugewiesene Vorhaben. Über Einplanen lässt sich ein ungeplantes Todo dem Monat zuordnen, danach über Woche und Tag konkretisieren. Klick auf eine Wochenzeile bzw. Tageszelle öffnet den zugehörigen Zeitraum.
- [ ] Bei mehr als zwei offenen Einträgen zeigt die breite Zelle zwei Titel mit Fokus zuerst und die Zahl weiterer Einträge. Die schmale Variante zeigt die offene Anzahl. Beide führen zur vollständigen Liste. Randtage bleiben auswählbar.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
