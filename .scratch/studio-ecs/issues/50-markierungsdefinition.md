---
stage: verify
---

# 50: Zielzuordnung aus einer einzigen Definition ausführen

**What to build:** studio:assignTarget als versionierte Datentabelle beschreiben. Die Adapter liefern geordnete Bewertungen und den Abstand. Die Schutzregeln für Route, bestätigte Ziele und Kollisionen bleiben in reanchor.ts.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 11, 49

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Schwellen 45, 90 und 30 sowie alle vier Ergebnisse stammen aus der Tabelle. Eine andere Zeilenfolge ist ohne Änderung des Auswerters prüfbar.
  - Prüfung: critical · Die Prüftabelle mit vertauschten Zeilen ändert nur die ausgewählte Regel · manual
  - Beleg: test · Die Prüftabelle ändert bei gleicher Eingabe den Gewinner allein durch Umordnen. Das System liest die Vorgaben aus marking-definition.ts. · 819066e77
- [x] Der Vergleich mit der bisherigen Funktion liefert für 1.260 Parametersätze dieselbe Entscheidung. Ohne Zweitplatzierten entsteht keine Mehrdeutigkeit.
  - Prüfung: critical · Sieben Abstände und beide Schlüsselzustände ergeben null Abweichungen zur Altregel · manual
  - Beleg: test · 1.260 Vergleiche mit der eingefrorenen Funktion bestanden. Zwei weitere Dezimalfälle prüfen die Korrektur an der exakten Grenze. · 819066e77
- [x] Der echte Reanchor-Korpus bleibt grün. Eine Kopie mit Abstand 32 beeinflusst weder die Vorgabe noch eine schon begonnene Messung.
  - Prüfung: review · Die ursprüngliche Zuordnung für 95/64 bleibt nach einem Kopielauf unverändert · manual
  - Beleg: test · Neun Fälle des Electron-Korpus und der Vergleich einer laufenden Kopie mit der Vorgabe bestanden. · 819066e77

## Comments

22.12.2026 · In #292 begonnen. Prüfung am gemeinsamen Stand.

22.12.2026 · [CI für 819066e77 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50989514474). 24.345 Tests bestanden, 30 übersprungen. Frühere Läufe meldeten TS2379 in RuleVariants.vue, die Komplexität der Vorlage und den deutschen Textanker in model-evidence.ts. Lokal überschritt EnvironmentView.ssr.test.ts die Frist von 5.000 ms. Im Nachlauf bestanden alle 48 Tests der vier betroffenen Dateien. [Nachweise](../research/deklarative-systeme.md#prüfläufe-des-durchstichs).
