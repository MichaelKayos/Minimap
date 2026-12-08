# 105: Fixtures: ein Ort, erwartete Werte als Daten

**What to build:** Die sprachneutralen Fixtures liegen in neun Ordnern nach vier Mustern, und bei zwei Sätzen stehen die erwarteten Werte in TypeScript statt in JSON. Ein späteres `cargo test` könnte sie so nicht lesen.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- Ein Ort für alles, was eine zweite Implementierung lesen soll: Vorschlag `fixtures/<port>/` im Wurzelordner, außerhalb von `src/`. Die Wahl in `docs/agents/domain.md` oder einem ADR festhalten.
- Erwartete Werte als JSON ergänzen: Aufzeichnungen der CLI (`src/shared/fixtures/claude-cli/**`, Erwartung heute in `tests/unit/shared/claude-cli.test.ts:27-36`) und Transkript-Zeilen (`src/main/adapters/claude-data/fixtures/*.json`).
- Fehlende Tabellen: die Unix-Startregel des Terminals (Shell-Argumente, Quoting, Marke, Rückfall der Locale: `adapters/platform/unix.ts:38-76,135-152`) und `ruleKeeps` des Wächter-Ports.
- Die Ticket-Änderungen bauen ihre Konfiguration im Test (`apply-change.test.ts:24-25`): als Daten in die Fixtures. Dazu je ein Fall mit CRLF und mit BOM.
- Die Plan-Angabe „15 Änderungsarten“ ist falsch, es sind 14; der Test, der die Liste pinnt, bleibt.

## Abnahmekriterien

- [ ] Alle sprachneutralen Fixtures liegen unter einem Ordner nach einem Muster; ein Test in `tests/lint/` prüft, dass unter `src/**/fixtures` keine mehr liegen.
- [ ] Die beiden Sätze von Aufzeichnungen haben `expected/*.json`, und die Tests vergleichen dagegen.
- [ ] Tabellen für die Unix-Startregel und `ruleKeeps` sind da und laufen.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
