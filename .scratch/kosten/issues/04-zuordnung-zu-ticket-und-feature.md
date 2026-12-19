---
stage: build
---

# 04: Zuordnung zu Ticket, Feature, Epic und Ordner

**What to build:** Die Summen je Session werden Ticket, Ticket-Typ, Feature, Epic und Ordner zugeordnet, nach festen Regeln für gestartete Sessions, Sessions an mehreren Tickets und Sessions ohne Ticket.

**Type:** task

**Blocked by:** 02, 13

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Session → Ticket über `sessions:` in der Frontmatter. Ticket → Feature → Ordner über den Pfad, wie im Session-Baum.
- [ ] Session → Feature direkt über `sessions:` in der `spec.md` (Session am Feature, nicht am Ticket). Sie zählt im Feature, aber bei keinem Ticket.
- [ ] Feature → Epic über `epic:` in der `spec.md`. Die Summe eines Epics zählt jede Session einmal, auch wenn sie an mehreren seiner Features hängt. Sessions, die mit einem Epic verknüpft sind (Ticket 13), zählen im Epic. Features ohne Epic stehen unter „Ohne Epic“.
- [ ] Jedes Ticket trägt seinen Typ (`**Type:**`, ohne Angabe `task`). Die Summen je Typ zählen eine Session an Tickets verschiedener Typen bei jedem Typ einmal.
- [ ] Eine Session an mehreren Tickets zählt bei jedem Ticket voll, mit der Angabe, mit wie vielen Tickets sie geteilt ist. In den Summen für Feature und Ordner zählt sie einmal. Hängen die Tickets an verschiedenen Features, zählt sie bei jedem dieser Features einmal, im Ordner einmal.
- [ ] *Gestartet aus*: Eine gestartete Session ohne eigenes Ticket erbt das Ticket ihrer startenden Session. In der Summe der startenden Session erscheint sie als eigener Posten und wird nicht doppelt gezählt.
- [ ] Sessions ohne Ticket, Feature und Epic, auch Fremde Sessions, landen unter „Ohne Ticket“.
- [ ] Archivierte und geschlossene Tickets zählen weiter mit. Ein gelöschtes Ticket gibt seine Sessions an „Ohne Ticket“ zurück.
- [ ] Ein reines Modul mit Unit-Tests für alle Regeln oben.

## Comments

- 2026-12-19: Gebaut in Welle 2 (implement-feature), Commits `89779e3a9`, `7000d74c0` auf `worktree-kosten-felder` (`src/shared/costs/assignment.ts`, `cost-sum.ts`). Eine gestartete Session erbt nur, wenn sie weder Ticket noch Feature noch Epic hat. Mit Zeitraum fallen Sessions ohne Tokens darin heraus; gemeldete Kosten, Dauer und Kennzahlen einer verbleibenden Session zählen ganz. Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): bereit. Ein gelöschtes oder unbekanntes Epic (weder in `workflow.json` noch an einem Feature) gibt seine Sessions an „Ohne Ticket“ zurück; geprüft beim Lesen.
