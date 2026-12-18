# 03: `v.strictObject` im Vertrag auflösen und sperren

**What to build:** Die 71 Stellen mit `v.strictObject` im Vertrag auf `v.object` umstellen oder als begründete Ausnahme behalten, und eine Lint-Regel verhindert neue.

**Type:** task

**Status:** needs-triage

## Befund

- `src/shared/contract/CLAUDE.md:13`: „`v.object`, nie `v.strictObject`: Der Router gibt dem Handler nur die Felder des Schemas; ein Feld zu viel darf nicht scheitern“ (ADR 0014).
- Trotzdem 71 Stellen in 14 Dateien, etwa Eingaben in `src/shared/contract/inbox.ts:57`, `:66`, `:70`, `src/shared/contract/shell.ts:43`, `src/shared/contract/inbox-access.ts` (`configuration`), dazu `src/shared/contract/interviews.ts` (17) und `src/shared/contract/personas.ts` (11).
- Ergebnis-Vereinigungen nutzen sie zum Unterscheiden: `src/shared/contract/native.ts:41` (`{ value } | { reason }`), `src/shared/contract/shell.ts:53-54`.
- Nur zwei Tests sichern die Regel, je für einen Bereich (`tests/unit/shared/contract/app.test.ts:22`, `tests/unit/shared/contract/settings.test.ts:25`). Ein älterer Client oder ein Feld mehr in der Oberfläche lässt eine Anfrage scheitern statt es wegzulassen.
- PR #49 (gemergt in 94b02eb4a) hat das nicht geändert: weiter 71 Stellen in 14 Dateien.

## Abnahmekriterien

- [ ] Keine Eingabe im Vertrag nutzt `v.strictObject`.
  - Prüfung: standard · Suche nach strictObject in Eingaben unter src/shared/contract findet nichts · manual
- [ ] Für Ergebnisse ist entschieden, ob Vereinigungen wie in `native.ts:41` strikt bleiben dürfen; die Entscheidung steht in `src/shared/contract/CLAUDE.md`.
  - Prüfung: standard · Regel und Code stimmen überein · manual
- [ ] Eine ESLint-Regel meldet `v.strictObject` unter `src/shared/contract/` außerhalb der erlaubten Ausnahmen, mit einem Test unter `tests/lint/`.
  - Prüfung: standard · Ein neues strictObject in einer Eingabe lässt den Lint-Test scheitern · manual
- [ ] Ein Test unter `tests/unit/shared/contract/` zeigt für einen der umgestellten Bereiche, dass ein Feld zu viel den Handler erreicht, ohne das Feld.
  - Prüfung: standard · Test grün · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Zahl und Stellen auf dem gemergten Stand geprüft; nur `native.ts:40` ist nach `:41` gerückt.
