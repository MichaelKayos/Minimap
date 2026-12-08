# 65: Typbasierte Lint-Regeln: vergessene Promises und unvollständige `switch`

**What to build:** ESLint läuft ohne Typinformation. `no-floating-promises`, `no-misused-promises` und `switch-exhaustiveness-check` sind darum aus. `src` hat 163 `void f()`-Aufrufe und 26 `switch`; die Fehler in den Nachrichten-Handlern (Review 3.5) hätte die erste Regel gefunden.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.2. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- In `eslint.config.js` für `src/**`: `languageOptions.parserOptions = { projectService: true, extraFileExtensions: ['.vue'] }` und die drei Regeln als Fehler.
- Heutige Befunde: beheben, wo es eine Zeile ist; den Rest in `eslint-suppressions.json` aufnehmen (die Liste darf danach nur schrumpfen). Die Zahl je Regel steht unter `## Comments`.
- Laufzeit von `npm run lint` vorher und nachher messen und festhalten. Wird ESLint deutlich langsamer, die typbasierten Regeln in einen eigenen Lauf legen.
- oxlint bleibt der erste Durchlauf; prüfen, ob oxlint eine der drei Regeln typbasiert kann, und sie dann dort einschalten (jede Regel läuft nur einmal, Spezifikation des Bereichs).

## Abnahmekriterien

- [ ] Ein Aufruf einer `async`-Funktion ohne `await`, `void` oder `catch` in `src/` lässt `npm run lint` scheitern (Test in `tests/lint/`).
- [ ] Ein `switch` über eine Vereinigung ohne alle Fälle lässt `npm run lint` scheitern (Test).
- [ ] Die Zahl der Unterdrückungen je Regel und die Laufzeit stehen unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.2.
