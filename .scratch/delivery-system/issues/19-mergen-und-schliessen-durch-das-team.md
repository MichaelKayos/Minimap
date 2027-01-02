# 19: Mergen und Schließen durch das Team

**What to build:** Zwei Schalter in der Teamdatei erlauben einem Team, nach festen Regeln selbst zu mergen und zu schließen; beide sind aus, bis der Nutzer sie einschaltet.

**Type:** task

**Blocked by:** 05, 13

**Status:** ready-for-agent

Plan: [Factory am Backlog](../specs/factory-am-backlog.md) · Entscheidungen F1, F2

**Anforderungen:** A6, A7

Eigenes Ticket auf Wunsch des Product Managers (28.12.2026): Es ist der riskanteste Teil, und der Rest soll nicht darauf warten.

Eingeschaltet stehen die Bedingungen aus F1 und F2 wörtlich in den Aufträgen von Delivery Manager und Bauenden. Ausgeschaltet bleibt es beim heutigen Text: Beides gibt der Nutzer frei.

**Grenzen:** Kein Schalter lockert eine Prüfregel. Er ändert weder `AGENTS.md` noch laufende Teams. Aufträge begrenzen, sie erzwingen nicht: Der Schutz des Hauptzweigs auf GitHub muss dieselben Prüfungen verlangen.

## Abnahmekriterien

- [ ] Beide Schalter sind in der Vorlage aus; der Skill fragt danach und nennt, was dagegen spricht.
  - Prüfung: critical · Test der Vorlage, Lesen des Skills · manual
- [ ] Mit eingeschaltetem Mergen nennt der Auftrag alle Bedingungen und Ausnahmen aus F1, mit Schließen die aus F2.
  - Prüfung: critical · Test je Bedingung · manual
- [ ] `pruefen` nennt, ob der Hauptzweig grüne CI vor dem Merge verlangt, oder dass es das nicht feststellen kann; ohne diesen Schutz lehnt es das Einschalten des Mergens ab.
  - Prüfung: critical · Test mit drei Fällen · manual
- [ ] Ein Schalter mit falschem Wert wird abgelehnt.
  - Prüfung: standard · Test · manual
- [ ] Der Nutzer hat eine Probe mit einem kleinen Pull Request abgenommen.
  - Prüfung: critical · Probe mit Datum · manual

## Comments
