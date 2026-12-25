# 91: „Starts je Tag“ gilt auch für Auslöser durch Tickets

**What to build:** Die Grenze „Starts je Tag“ eines Autopiloten zählt auch Läufe, die ein Ticket auslöst (angelegt, verschoben, geändert, bereit). Heute gilt sie nur für Pull Requests; ein Agent könnte über Tickets viele Läufe nacheinander starten.

**Type:** task

**Status:** needs-triage

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Entscheidung 275

**Anforderungen:** A23

Am Code gelesen, nicht nachgestellt (Stand 25. Dezember 2026): `looping` in `src/main/workflows/triggers/admission.ts` gibt ohne Pull Request sofort `false` zurück. `optionsFit` in `src/main/workflows/proposals/check.ts` lässt `startsPerDay` nur für Auslöser durch Pull Requests zu. Begrenzt ist heute nur, wie viele Läufe zugleich arbeiten.

## Abnahmekriterien

- [ ] Hat ein eingeschalteter Autopilot an einem Tag so viele Läufe durch Tickets gestartet, wie „Starts je Tag“ erlaubt, startet kein weiterer. Ohne eigenen Wert gilt dieselbe Vorgabe wie für Pull Requests.
  - Prüfung: critical · Test je Ereignis (`ticket.created`, `ticket.moved`, `ticket.changed`, Status `ready-for-agent`), mit und ohne eigenen Wert · manual
- [ ] Die Oberfläche sagt mit einem Wort, dass die Tagesgrenze ihn hält, wie bei Pull Requests; ein neues Einschalten zählt von vorn.
  - Prüfung: standard · Test des Zustands; Text in beiden Sprachen · manual
- [ ] Der Nutzer stellt die Grenze für Auslöser durch Tickets an derselben Stelle ein; `autopilots.propose` nimmt den Wert für sie an.
  - Prüfung: standard · Test der Prüfung eines Vorschlags; Komponententest der Einstellung · manual
- [ ] Die Grenze je Pull Request bleibt, wie sie ist.
  - Prüfung: standard · Die bestehenden Tests in `admission` laufen unverändert · manual

## Offen

- Gilt die Grenze auch für den Autopiloten des Boards (`src/shared/autopilot/queue.ts`)? Er begrenzt heute die Sessions zugleich und die Dauer eines Laufs, nicht die Starts je Tag.

## Comments
