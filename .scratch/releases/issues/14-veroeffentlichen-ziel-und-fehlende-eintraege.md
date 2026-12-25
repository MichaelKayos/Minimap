# 14: „Veröffentlichen …“: Ziel und fehlende Einträge

**What to build:** „Veröffentlichen …“ wählt als Ziel für offene Tickets das nächsthöhere offene Release vor und nennt Einträge des Umfangs, die es nicht mehr gibt.

Plan: [Releases](../spec.md) · Entscheidungen D9, D11; Festlegungen 2, 8, 16

**Anforderungen:** A7

**Type:** task

**Status:** needs-triage

Heute ist das erste andere offene Release vorgewählt (`targetOf` in `PublishReleaseDialog.vue`, Reihenfolge aus `publishTargets`); wer 0.4.0 veröffentlicht, während 0.3.0 offen ist, verschiebt ohne Hinsehen zurück. „nicht gefunden“-Einträge stehen auf der Seite, im Dialog nicht.

## Abnahmekriterien

- [ ] Vorgewählt ist das offene Release mit der nächsthöheren Version nach SemVer; gibt es keines, das nächstniedrigere; gibt es kein anderes offenes, „Weglassen“.
  - Prüfung: standard · Unit-Test der Auswahl mit Releases darüber, nur darunter und ohne anderes · manual
- [ ] Der Dialog nennt die Zahl der Einträge, die es nicht mehr gibt („2 nicht gefunden“), mit ihren Kennungen; sie kommen nicht in `shipped` und sperren nicht.
  - Prüfung: standard · Komponententest mit einem fehlenden Ticket und einem fehlenden Feature · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
