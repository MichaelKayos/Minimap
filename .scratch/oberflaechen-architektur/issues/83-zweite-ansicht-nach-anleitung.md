# 83: Zweite Ansicht: ein frischer Agent baut sie allein nach Anleitung

**What to build:** Der Nachweis, dass der Vertrag nicht nur zur eigenen Probe passt: Ein Agent ohne Vorwissen baut eine zweite, vorher unbekannte Ansicht und ändert dabei keine Datei des Rahmens und der Host-API.

**Type:** prototype

**Blocked by:** 25, 37, 38

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 96, 99

**Anforderungen:** A14

Der Code ist zum Wegwerfen und wird nicht gemergt. Die Aufgabe wählt der Nutzer erst, wenn Ticket 38 gebaut ist; sie steht vorher in keinem Ticket, damit niemand den Rahmen darauf zuschneidet.

## Abnahmekriterien

- [ ] Der Nutzer nennt die Ansicht nach dem Bau von Ticket 38: mit eigenem Zustand, in Feld und rechter Leiste, mit Titel und Statuswort.
  - Prüfung: review · Aufgabe mit Datum im Kommentar, jünger als der Commit von Ticket 38 · manual
- [ ] Ein frischer Agent baut sie in einem eigenen Arbeitsbaum, nur mit der Aufgabe und dem Rezept aus `docs/howto/`, ohne Hilfe der bauenden Sitzung.
  - Prüfung: review · Auftrag des Agenten im Wortlaut im Kommentar · manual
- [ ] Sein Diff ändert 0 Dateien der Pfadliste aus A14.
  - Prüfung: standard · Test aus Ticket 38 gegen seinen Commit · test
- [ ] Wo er scheiterte oder raten musste, steht im Kommentar; Lücken im Rezept sind behoben, Lücken im Vertrag liegen dem Nutzer vor Ticket 39 vor.
  - Prüfung: review · Liste im Kommentar · manual

## Comments

- 2026-12-25, angelegt aus der dritten Prüfung des Plans (Entscheidung 99).
