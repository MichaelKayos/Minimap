# 71: Bibliothek: Anforderungen schreiben

**What to build:** Der Plan der Bibliothek bekommt Anforderungen mit IDs: welche Basis-Komponenten und Dienste es gibt, was sie sichern und wie Erweiterungen sie bekommen; danach werden die Bau-Tickets geschnitten.

**Type:** task

**Blocked by:** 70

**Status:** ready-for-human

Plan: [Komponenten-Bibliothek des Rahmens](../specs/komponenten-bibliothek.md) · Lösung · Entscheidungen 1, 4, 5, 6, 7, 10

Skill: `define-requirements`, mit dem Nutzer. Läuft nur, wenn G2 erfüllt ist (Entscheidung 8). Der Umbau des Rahmens wartet nicht darauf (dort Entscheidungen 62 und 63).

## Abnahmekriterien

- [ ] Der Plan hat Anforderungen mit IDs, je mit Quelle und Prüfung; sie decken das Maß aus Entscheidung 6, die Herausgabe über `@minimap/extension-api` (Entscheidung 10), die Liste der Basis-Komponenten und was aus den 12 Dateien in `components/ui/` wird.
  - Prüfung: review · `npm run wertstrom:spur` meldet keine fehlenden Anforderungen · manual
- [ ] Die offenen Fragen des Plans sind beantwortet oder als Frage an den Nutzer gestellt: was „Enterprise-Software“ als Maß heißt, Komponente gegen CSS-Klasse, welche Regel in `docs/architecture.md` sich ändert.
  - Prüfung: review · Abschnitt „Offene Fragen“ nachgeführt · manual
- [ ] Die Bau-Tickets sind mit `slice-tickets` geschnitten, darunter je Bereich eines für die Umstellung (Entscheidung 10).
  - Prüfung: standard · `npm run wertstrom:spur` meldet keine Muss-Anforderung ohne Ticket · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „Komponenten-Bibliothek des Rahmens“.
