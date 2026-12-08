# 06: Ansicht „Kosten“

**What to build:** Eine eigene Ansicht je Ordner zeigt Tokens und geschätzte Kosten für den Ordner, je Feature, je Ticket, je Session und je Modell, über die Zeit, mit Export als CSV.

**Type:** task

**Blocked by:** 03, 04, 05

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Ansicht erreicht man aus dem Fenster des Ordners (Ort nach kurzem Prototyp oder Absprache: Reiter, Menü oder Knopf in der Kopfzeile). Sie ist mit der Tastatur bedienbar.
- [ ] Oben stehen Gesamtsumme und Zeitraum (7 Tage, 30 Tage, alles, eigener Zeitraum). Darunter eine Tabelle nach Feature → Ticket → Session zum Aufklappen, dazu „Ohne Ticket“. Jede Zeile zeigt Tokens und Betrag, sortierbar.
- [ ] Eine Aufschlüsselung nach Modell und nach Art der Tokens, und ein Verlauf je Tag.
- [ ] Geld steht immer als „geschätzt (API-Preise)“ da beziehungsweise als „gemeldet“, in Worten und nicht nur als Symbol. „Preis unbekannt“ und „geteilt mit n Tickets“ sind sichtbar. Sessions, deren Transkript gelöscht ist, sind gekennzeichnet.
- [ ] Ein Klick auf eine Session öffnet sie (wie im Session-Baum), ein Klick auf ein Ticket öffnet die Ticket-Details.
- [ ] Export als CSV mit einer Zeile je Session, Modell und Tag, samt Ticket und Feature.
- [ ] Deutsch und Englisch, Komponententests mit der Fake-API, ein E2E-Fall mit einem Fixture-Transkript.

## Comments
