# 04: Zuordnung zu Ticket, Feature und Ordner

**What to build:** Die Summen je Session werden Ticket, Feature und Ordner zugeordnet, nach festen Regeln für gestartete Sessions, Sessions an mehreren Tickets und Sessions ohne Ticket.

**Type:** task

**Blocked by:** 02

**Status:** needs-triage

## Abnahmekriterien

- [ ] Session → Ticket über `sessions:` in der Frontmatter. Ticket → Feature → Ordner über den Pfad, wie im Session-Baum.
- [ ] Eine Session an mehreren Tickets zählt bei jedem Ticket voll, mit der Angabe, mit wie vielen Tickets sie geteilt ist. In den Summen für Feature und Ordner zählt sie einmal. Hängen die Tickets an verschiedenen Features, zählt sie bei jedem dieser Features einmal, im Ordner einmal.
- [ ] *Gestartet aus*: Eine gestartete Session ohne eigenes Ticket erbt das Ticket ihrer startenden Session. In der Summe der startenden Session erscheint sie als eigener Posten und wird nicht doppelt gezählt.
- [ ] Sessions ohne Ticket, auch Fremde Sessions, landen unter „Ohne Ticket“.
- [ ] Archivierte und geschlossene Tickets zählen weiter mit. Ein gelöschtes Ticket gibt seine Sessions an „Ohne Ticket“ zurück.
- [ ] Ein reines Modul mit Unit-Tests für alle Regeln oben.

## Comments
