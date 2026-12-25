# 44: Die Invarianten der Sessions gehören dem Bereich Sessions

**What to build:** Welche Regeln für Sessions gelten müssen (nie zwei Prozesse in eine Session, ein Zuhause je Session), wer sie heute hält und wie der Bereich Sessions sie nach dem Umzug selbst sichert.

**Type:** research

**Blocked by:** 39

**Status:** ready-for-human

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 5 · Entscheidung 26

**Anforderungen:** A15

Der Rahmen setzt nur „ein Zuhause je Inhalt“ im Register durch (Ticket 23). Blockiert die drei Tickets der Sessions und den Umzug des Terminals (48).

## Abnahmekriterien

- [ ] Eine Liste nennt jede Invariante der Sessions mit der Stelle im Code, die sie heute hält, und ob diese Stelle Rahmen oder Bereich ist.
  - Prüfung: review · Tabelle Invariante → Datei → Klasse im Kommentar oder unter `research/` · manual
- [ ] Für jede Invariante, die heute der Rahmen hält, steht fest, wie der Bereich Sessions sie nach dem Umzug hält, und welcher Test das sichert.
  - Prüfung: review · Je Invariante ein Test genannt, vorhanden oder als Kriterium in Ticket 45 bis 48 ergänzt · manual
- [ ] Offene Punkte sind dem Nutzer als Frage gestellt; die Antworten stehen als nummerierte Entscheidungen im Plan.
  - Prüfung: critical · Der Nutzer bestätigt die Liste im Kommentar · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-24, Person: Die Invarianten bestätigt der Nutzer in einer Sitzung, nicht im Lauf des Orchestrators (Entscheidungen 70 und 75).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
