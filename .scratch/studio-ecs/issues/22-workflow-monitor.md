# 22: Monitor, Journal und Wiederanlauf

**What to build:** Laufansicht und Zeitleiste lesen denselben Prüfpunkt. Die Simulation einer Kopie verwendet genau deren Graph und Testeingaben.

**Type:** task

**Plan:** [Entscheidungen D4, D7, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 12, 13, 21

**Status:** ready-for-agent

## Umsetzungsschnitt

Die vorhandenen Monitor- und Journalabfragen wiederverwenden. Eine Spur gehört genau zu Definition, Fassung und Lauf. Fortsetzen verwendet denselben Lauf, Abzweigen eine neue ID. Das unabhängige Canvas-Beispiel aus #276 ist als solches benannt. Es liefert keinen Beleg für eine eigene Variante.

## Abnahmekriterien

- [ ] Bei einer geänderten Kopie zeigt der Kopf Fassung, aktiven Schritt und Wartegrund. Ein unabhängiges Canvas-Beispiel wird nie als Nachweis dieser Kopie gewertet.
  - Prüfung: critical · Der Laufkopf nennt die getestete Kopie · studio
- [ ] Pause, Fortsetzen, Stopp, Abbruch, Wiederholung und Abzweig bleiben unterscheidbar. Ein Neustart gleicht begonnene Wirkungen ab, bevor er fortsetzt.
  - Prüfung: critical · Abzweig und Wiederaufnahme haben unterschiedliche Laufkennungen · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Journey vom absichtlichen Fehler über den Wartepunkt zur Wiederaufnahme, danach Berichtsexport · studio

## Comments

21.12.2026 · Übergabe an den Autopilot. Stand der Kopie über Monitor und Journal belegen.
