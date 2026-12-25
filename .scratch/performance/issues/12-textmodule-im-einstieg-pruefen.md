---
stage: verify
---

# 12: Textmodule im Einstieg prüfen und das Budget senken

**What to build:** `npm run budget` meldet jeden Text, der nicht zur Startseite gehört und trotzdem vor dem ersten Bild lädt, mit Datei. Das Budget sinkt auf die neue Größe.

**Type:** task

**Blocked by:** 07, 11

**Status:** needs-triage

Plan: [Einstieg der Oberfläche verkleinern](../specs/einstieg-verkleinern.md) · Entscheidungen 1, 2

**Anforderungen:** A1, A2, A3, A6

## Entwurf

- `scripts/quality/entry-report.mjs`: Textmodule im Einstieg auflisten, Bytes für Texte und Code getrennt, Anzahl der Dateien.
- `scripts/quality/entry-budget.json`: Liste erlaubter Textmodule neben `forbiddenPackages`. `use-i18n.ts` und `shared/i18n/index.ts` sind im Einstieg verboten.
- `eagerBytes` auf 400.000 (Grenze 440.000).
- `docs/architecture.md`, Zeile „Budget des Einstiegs“, nachführen.

## Abnahmekriterien

- [x] Ein Textmodul außerhalb der Liste lässt `npm run budget` scheitern, und die Meldung nennt Datei und Ausweg
  - Prüfung: standard · Test mit erfundenem Bericht · `tests/unit/scripts/entry-budget.test.ts`
  - Beleg: test · `tests/unit/scripts/entry-budget.test.ts` bestanden · 9477f9015
- [x] Der volle Textzugang `use-i18n.ts` im Einstieg lässt `npm run budget` scheitern
  - Prüfung: standard · Test, dazu Import probeweise in `App.vue` eingebaut · `tests/unit/scripts/entry-budget.test.ts`
  - Beleg: test · derselbe Test; Import in `App.vue` probeweise eingebaut, Budget scheitert · 9477f9015
- [x] Der Bericht nennt Bytes für Texte und Code getrennt
  - Prüfung: standard · Test · `tests/unit/scripts/entry-budget.test.ts`
  - Beleg: test · `tests/unit/scripts/entry-budget.test.ts` bestanden · 9477f9015
- [x] Ein neuer Text in einem Bereich außerhalb der Startseite ändert `eagerBytes` nicht
  - Prüfung: standard · Text von 5.000 Zeichen probeweise in `de/studio.ts`, zwei Builds verglichen · manual
  - Beleg: befehl · 5.000 Zeichen mehr in `de/studio.ts`: `eagerBytes` vorher und nachher 362.237 · 9477f9015
- [ ] Das Budget steht auf 400.000, und `npm run budget` ist grün
  - Prüfung: standard · `npm run budget` · manual

## Comments

- 2026-12-25, umgesetzt (`7535cd5d3`, `b1748b855`). Das Budget steht auf 375.000 statt der geplanten 400.000, weil der Einstieg kleiner ausfiel (362.237 Bytes, Grenze 412.500); `npm run budget` ist grün. Das Kriterium nennt 400.000 und bleibt deshalb offen. `Entwurf grün` auf `9477f9015`.
