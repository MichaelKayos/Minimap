# 04: Quellen aus GitHub und Git lesen

**What to build:** Ein Port liefert Pull Requests, Läufe, Releases, Coverage, Merges und Bug-Tickets eines Projekts als Eingabe der Berechnung.

**Plan:** [Spezifikation](../spec.md), Entscheidungen 2, 3, 6 und 9

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Abfragen und Grenzen stehen in `scripts/measure/metriken.mjs` und `docs/metriken.md`. Fake für den Port unter `tests/fakes/`.

## Abnahmekriterien

- [ ] Der Port steht unter `src/main/ports/`, der Zugriff auf `gh` nur im Adapter `src/main/adapters/github-cli/`; Antworten werden mit Valibot gelesen.
  - Prüfung: standard · `npm run lint` und Unit-Tests mit Fixtures grün · manual
- [ ] Er listet die Workflows mit ihren Läufen auf dem Standardbranch, der häufigste zuerst.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Fehler kommen als geschlossene Gründe zurück: `gh` fehlt, nicht angemeldet, kein Zugriff, Netz, unlesbare Antwort. Nichts wirft.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Ein Abruf lässt sich abbrechen und hat eine Frist; danach läuft kein `gh` weiter.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Mehr als 1000 Läufe in einer Woche werden als unvollständig gemeldet, nicht still gekürzt.
  - Prüfung: standard · Unit-Test grün · manual
- [ ] Ohne GitHub kommen Merge-Commits der Hauptlinie und Anlagedaten der Bug-Tickets aus Git; der Ordner der Tickets folgt `backlog` in `ENVIRONMENT.md`.
  - Prüfung: standard · Test mit echtem Git-Repository grün · manual
- [ ] Kein Ergebnis enthält Namen oder Logins.
  - Prüfung: review · Typen und Fixtures ohne Personenfelder · manual

## Comments
