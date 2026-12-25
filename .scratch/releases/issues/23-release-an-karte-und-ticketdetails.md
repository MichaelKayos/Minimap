# 23: Release an Karte und Ticketdetails

**What to build:** Die Karte auf dem Board und die Ticketdetails nennen, in welchem Release ein Ticket steht, und führen zur Seite dieses Releases.

Plan: [Releases](../spec.md) · Vorschlag D33; Entscheidungen D1, D3, D10; Festlegung 15

**Anforderungen:** A13

**Type:** task

**Status:** needs-triage

Erstes Ticket des Inkrements „Release am Ticket“. Ein Ticket steht in einem Release, wenn es selbst, sein Feature oder das Epic seines Features im Umfang steht (`resolveEntries` in `src/shared/releases/scope.ts`). In Tickets oder `spec.md` kommt weiter kein Feld dazu (D3, ADR 0042): Die Zuordnung wird aus den Release-Dateien gelesen. Einstieg: `BoardCard.vue`, `TicketDetails.vue`, Store `releases`. Vor dem Bau die Stelle an der Karte und in den Details im Clickdummy zeigen.

## Abnahmekriterien

- [ ] Eine reine Funktion in `src/shared/releases/` gibt zu einem Ticket seine Releases: offene mit Version, veröffentlichte nur, wenn es in `shipped` steht; über Ticket, Feature oder Epic im Umfang.
  - Prüfung: standard · Unit-Tests je Weg der Zuordnung und für ein Ticket in zwei Releases · manual
- [ ] Die Karte auf dem Board trägt die Version des offenen Releases als Plakette, bei mehreren die kleinste und die Zahl („0.3.0 +1“) wie im Backlog der Planungsfläche; ohne Release steht nichts da.
  - Prüfung: standard · Komponententest der Karte mit keinem, einem und zwei Releases · manual
- [ ] Die Ticketdetails nennen jedes Release mit Version, Name und Status als Wort; ein veröffentlichtes heißt „ausgeliefert in 0.1.0“; die Version öffnet die Seite des Releases.
  - Prüfung: standard · Komponententest der Details, Klick öffnet die Seite · manual
- [ ] Ändert sich eine Release-Datei, ziehen Karte und Details ohne Neuladen nach; ohne Ordner `releases/plan/` kostet das Board keinen zusätzlichen Lesevorgang je Ticket.
  - Prüfung: review · Test mit Ereignis `releases.state`; Blick auf die Zahl der Aufrufe · manual
- [ ] Karte und Details sind in der echten App bei 1280 und 1030 px gegen den Clickdummy geprüft.
  - Prüfung: review · Bilder beider Breiten · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt als nächstes Inkrement des Bereichs (Plan, „Offen für später“ 2). D33 ist ein Vorschlag und wartet auf den Nutzer.
