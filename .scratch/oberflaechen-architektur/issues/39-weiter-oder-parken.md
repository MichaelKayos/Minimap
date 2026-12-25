# 39: Entscheidung nach dem ersten Inkrement: weiter oder parken

**What to build:** Nach dem kleinsten Inkrement (Stufen 0, 1 und 3) entscheidet der Nutzer an den gemessenen Werten, ob der Umbau mit den Stufen 2 und 4 bis 7 weitergeht.

**Type:** review

**Blocked by:** 25, 37, 38, 83

**Status:** ready-for-human

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 21, 41, 48, 96, 99, 100, 109

**Anforderungen:** A14

Dieses Ticket blockiert Ticket 27 und jedes Ticket der Stufen 2 und 4 bis 7.

## Abnahmekriterien

- [ ] Der Kommentar nennt je Schwelle „erfüllt“ oder „verfehlt“: Probe ändert 0 Dateien der Pfadliste; die zweite Ansicht (Ticket 83) ändert 0; geladene Ansichten in 100 ms (Median, zehn Läufe); Budget des Einstiegs hält; keine Liste länger als auf `9778abb16`. Ist eine verfehlt, ist Parken die Vorgabe (Entscheidung 99).
  - Prüfung: review · Tabelle Schwelle → Wert → Urteil mit Befehl · manual
- [ ] Der Kommentar nennt die gemessenen Werte gegen die Tabelle „Ziel“ des Plans: Dateien von Rahmen und Host-API im Commit der Probe, Länge der Erlaubnisliste, Länge der Liste der Importeure der Rahmen-Stores, Budget des Einstiegs, Zeit bis zum Erscheinen einer geladenen Ansicht (Grenze 100 ms, Entscheidung 89).
  - Prüfung: review · Werte mit Datum und Befehl · manual
- [ ] Der Kommentar sagt, ob die Hypothese nach ihren eigenen Worten widerlegt ist (Befund aus Ticket 12, Tests aus 38 und 83).
  - Prüfung: review · Urteil mit Beleg · manual
- [ ] Der Nutzer entscheidet „weiter“ oder „parken“; die Entscheidung steht nummeriert im Plan, und bei „parken“ sind Ticket 27 und die Tickets der Stufen 2 und 4 bis 7 zurückgestellt, und das Gebaute geht nach `main`, wenn alle Prüfungen grün sind (Entscheidung 100).
  - Prüfung: critical · Der Nutzer trägt die Entscheidung ein oder bestätigt sie im Kommentar · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, Messwert zu Entscheidung 89 nachgetragen (Ticket 13).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
