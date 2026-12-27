# 105: Verzögertes Beenden der E2E-App unter Windows untersuchen

**What to build:** Den Grund für das Überschreiten der 15-Sekunden-Grenze beim Aufräumen isolierter Testprofile bestimmen und einen belegbar geordneten Abschluss ermöglichen.

**Type:** research

**Status:** needs-triage

[Prüfstand der Persistenz](../../architecture/specs/persistenz-pruefung.md). Im Kernlauf waren alle 34 Fälle erfolgreich. Beim Aufräumen meldete der Läufer ein hartes Ende. Auch im vollständigen Lauf trat die Meldung auf. Bei separater Prüfung von vier Fällen zu Anordnung, Neustart und Beenden blieb sie aus.

## Abnahmekriterien

- [ ] Der Test protokolliert die letzte erreichte Phase bei Rückfrage, Fensterabbau, ausstehenden Schreibvorgängen, PTY-Abbau und Prozessende ohne Inhalte von Sitzungen.
- [ ] Der Vergleich eines einzelnen Neustarts mit einem längeren Lauf zeigt, wann die Verzögerung erstmals auftritt. Profil, Plattform und Last sind dokumentiert.
- [ ] Eine bestätigte letzte Änderung lässt sich nach erneutem Start lesen. Ein erzwungenes Ende ist im Bericht von einem geordneten Ende unterscheidbar.

## Comments

Bis zur Klärung belegt ein erfolgreicher Journey-Test allein keinen geordneten Abschluss. Die Untersuchung verwendet ausschließlich eigene Testprofile.
