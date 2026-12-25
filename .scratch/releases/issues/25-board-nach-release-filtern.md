# 25: Board nach Release filtern

**What to build:** Das Board eines Features lässt sich auf die Tickets eines offenen Releases einschränken.

Plan: [Releases](../spec.md) · Vorschlag D33; Entscheidung D14

**Anforderungen:** A13

**Type:** task

**Blocked by:** 23

**Status:** needs-triage

Ergänzt die Filter des Boards um das Release; die Zuordnung kommt aus der Funktion von Ticket 23. Der Filter gilt für die Sitzung des Fensters wie die übrigen Filter des Boards.

## Abnahmekriterien

- [ ] Der Filter bietet die offenen Releases, in denen Tickets dieses Features stehen; ohne solche gibt es ihn nicht.
  - Prüfung: standard · Komponententest mit keinem und zwei Releases · manual
- [ ] Mit gewähltem Release zeigt das Board nur dessen Tickets; die Spaltenzahlen zählen nur diese; der Filter steht als Wort da und lässt sich mit einem Klick lösen.
  - Prüfung: standard · Komponententest der Spalten und der Zahlen · manual
- [ ] Von der Seite eines Releases öffnet der Titel eines Features sein Board mit diesem Filter.
  - Prüfung: standard · Komponententest der Navigation · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt als nächstes Inkrement des Bereichs. D33 ist ein Vorschlag und wartet auf den Nutzer.
