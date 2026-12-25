# 24: Aus den Ticketdetails einplanen

**What to build:** In den Ticketdetails lässt sich ein Ticket in ein offenes Release einplanen oder aus einem herausnehmen, mit Diff vor dem Schreiben.

Plan: [Releases](../spec.md) · Vorschlag D33; Entscheidungen D8, D10, D15, D16

**Anforderungen:** A13, A2, A3

**Type:** task

**Blocked by:** 23

**Status:** needs-triage

Nutzt die Änderung und den Diff der Planungsfläche (`src/shared/releases/planning.ts`, `ReleaseDiffDialog.vue`); geschrieben wird hier sofort nach dem Diff, nicht gesammelt, weil die Details keine Leiste „n Änderungen“ haben. Ein Ticket, das nur über sein Feature oder Epic im Release steht, lässt sich hier nicht herausnehmen; die Details nennen dann das Feature oder Epic.

## Abnahmekriterien

- [ ] „Einplanen in …“ bietet die offenen Releases, in denen das Ticket noch nicht selbst steht; nach dem Diff steht es in `scope` des gewählten Releases.
  - Prüfung: standard · Komponententest mit zwei offenen Releases prüft Auswahl, Diff und einen Aufruf nur mit `scope` · manual
- [ ] „Aus 0.3.0 nehmen“ entfernt den eigenen Eintrag nach dem Diff; steht das Ticket über Feature oder Epic im Release, gibt es die Aktion nicht.
  - Prüfung: standard · Komponententests für beide Fälle · manual
- [ ] Hat sich die Release-Datei seit dem Lesen geändert, schreibt Minimap nichts und nennt den Grund.
  - Prüfung: critical · Komponententest mit Ablehnung `changed` · manual
- [ ] Ungespeicherte Züge der Planungsfläche für dasselbe Release gehen dabei nicht verloren.
  - Prüfung: critical · Test mit offenem Zug im Store `release-planning` und Schreiben aus den Details · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt als nächstes Inkrement des Bereichs. D33 ist ein Vorschlag und wartet auf den Nutzer.
