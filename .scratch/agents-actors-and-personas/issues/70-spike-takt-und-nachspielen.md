# 70: Spike: reiner Takt und Nachspielen ohne Wirkungen

**What to build:** Eine Wegwerfprobe von `tick` mit dem Knotensatz aus dem [Entwurf](../specs/minimap-agenten.md#knotensatz-des-mini-brains-geschlossen-als-daten), die die zehn Fälle aus #115 und die drei neuen Fälle durchspielt und ein Journal nachspielt, ohne eine Wirkung auszuführen.

**Type:** research

**Blocked by:** 69

**Status:** resolved

## Abnahmekriterien

- [x] Alle 13 Fälle als Folge von Ereignissen mit erwarteten Beschlüssen, Wirkungen und `trace`; Ergebnis je Fall im Ticket.
  - Prüfung: review · Kein Fall greift in einen Turn ein, Freigaben nie im Aktionsraum · manual
  - Beleg: manuell · 13 von 13 Fällen bestanden (`node cases.ts` unter `research/spike-70/`, nachgerechnet am 24. Dezember 2026); je Fall im [Ergebnis](../research/spike-70/ergebnis.md), Abschnitt „Die 13 Fälle“
- [x] Zustände der Knoten (`success`, `failure`, `running`) und das Verbrauchen von Tatsachen nach dem Entwurf: Ein Ast mit `read` endet in `running` und läuft am Takt mit dem Ergebnis weiter; eine beantwortete Nachricht löst Ast 3 nicht erneut aus.
  - Prüfung: standard · Fälle „Lesen über zwei Takte“ und „Antwort verbraucht Nachricht“ · manual
  - Beleg: manuell · [Ergebnis](../research/spike-70/ergebnis.md), Abschnitt „Abnahmekriterien“, Punkt 2; die Lesart „Quittungsbuch“ ist mit E152 entschieden
- [x] Nachspielen eines Journals mit Gedanken ergibt dasselbe Weltbild und ruft weder Modell noch Operation.
  - Prüfung: standard · Zähler der Wirkungen bleibt 0 · manual
  - Beleg: manuell · In 21 Läufen dasselbe Weltbild, Zähler der Wirkungen 0 ([Ergebnis](../research/spike-70/ergebnis.md), Punkt 3)
- [x] Ein Baum mit unbekanntem Knoten ergibt den Status „Verhalten fehlerhaft“, keine stille Untätigkeit.
  - Prüfung: standard · Fall in der Probe · manual
  - Beleg: manuell · 8 von 8 Fehlerfällen ergeben „Verhalten fehlerhaft“ und planen nichts ([Ergebnis](../research/spike-70/ergebnis.md), Punkt 4)
- [x] Empfehlung: Knotensatz reicht, fehlt oder ist zu groß; Vergleich mit dem Autopiloten als fest verdrahtetem Mini-Brain.
  - Prüfung: review · Empfehlung folgt aus den Fällen · manual
  - Beleg: manuell · Der Knotensatz reicht und ist eher zu groß; erster Schnitt mit sieben Knoten (E152). 16 Lücken des Entwurfs stehen im [Ergebnis](../research/spike-70/ergebnis.md), Abschnitt „Lücken im Entwurf“

## Comments

- 2026-12-24: Spike gelaufen; Probe und Ausgabe liegen unter `research/spike-70/`. Der Nutzer hat die Festlegungen daraus entschieden (Q142, E152). Geschlossen nach E112.
