---
stage: verify
---

# 22: Fixtures: ein Ort, erwartete Werte als Daten

**Früher:** `technik/105`

**What to build:** Die sprachneutralen Fixtures liegen in neun Ordnern nach vier Mustern, und bei zwei Sätzen stehen die erwarteten Werte in TypeScript statt in JSON. Ein späteres `cargo test` könnte sie so nicht lesen.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- Ein Ort für alles, was eine zweite Implementierung lesen soll: Vorschlag `fixtures/<port>/` im Wurzelordner, außerhalb von `src/`. Die Wahl in `docs/agents/domain.md` oder einem ADR festhalten.
- Erwartete Werte als JSON ergänzen: Aufzeichnungen der CLI (`src/shared/fixtures/claude-cli/**`, Erwartung heute in `tests/unit/shared/claude-cli.test.ts:27-36`) und Transkript-Zeilen (`src/main/adapters/claude-data/fixtures/*.json`).
- Fehlende Tabellen: die Unix-Startregel des Terminals (Shell-Argumente, Quoting, Marke, Rückfall der Locale: `adapters/platform/unix.ts:38-76,135-152`) und `ruleKeeps` des Wächter-Ports.
- Die Ticket-Änderungen bauen ihre Konfiguration im Test (`apply-change.test.ts:24-25`): als Daten in die Fixtures. Dazu je ein Fall mit CRLF und mit BOM.
- Die Plan-Angabe „15 Änderungsarten“ ist falsch, es sind 14; der Test, der die Liste pinnt, bleibt.

## Abnahmekriterien

- [x] Alle sprachneutralen Fixtures liegen unter einem Ordner nach einem Muster; ein Test in `tests/lint/` prüft, dass unter `src/**/fixtures` keine mehr liegen.
- [x] Die beiden Sätze von Aufzeichnungen haben `expected/*.json`, und die Tests vergleichen dagegen.
- [x] Tabellen für die Unix-Startregel und `ruleKeeps` sind da und laufen.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
- 2026-12-09, umgesetzt (Sonnet 5.5). `npm run check` grün (`VITEST_MAX_WORKERS=2`): vorher 413 Dateien, 4380 bestanden, 15 übersprungen; nachher 416 Dateien, 4458 bestanden, 15 übersprungen. Nur Linux geprüft; Windows, macOS, CI und E2E nicht.
- Ort: `fixtures/<Bereich>/` im Wurzelordner: `canvas`, `claude-cli`, `claude-data`, `claude-settings`, `file-watcher`, `files`, `path-containment`, `platform`, `pty`, `screen-settle`, `sessions`, `text-shape`, `workflow-changes`. Alles mit `git mv` verschoben, auch `text-files.json` (reliability/03) und das erweiterte `text-shape.json` (reliability/07). Die Wahl steht in `docs/agents/domain.md`, Abschnitt „Fixtures“. `.gitattributes` und `tests/fake-claude/claude.cjs` zeigen auf die neuen Pfade; Kommentare in `src/` ebenso. Der Test `tests/lint/fixtures-ort.test.ts` prüft, dass unter `src/**/fixtures` nichts liegt und jeder Bereich ein Ordner mit Dateien ist.
- Erwartete Werte: `fixtures/claude-cli/expected/<Version>.json` (12 Fälle: Aufzeichnung(en), Funktion, Erwartung; `null` heißt `undefined`) und `fixtures/claude-data/expected/{history,summary,subagent-meta,subagent-endings}.json`. Die Tests lesen sie als Tabelle. Die Erwartungen wurden einmal vom Code erzeugt und gegen die bisherigen Zusprüche geprüft (jeder alte Wert kommt vor); sie sind jetzt vollständiger (ganze Objekte statt Teilen). Was nicht 1:1 eine Zeile aus `lines.json` war (erfundene Zeilen, abgeschnittene Zeilen, Datei-Läufe, gefälschter Status), bleibt im Test.
- Neue Tabellen: `fixtures/platform/unix-launch.json` (5 Fälle Quoting, 10 Fälle Terminal: Shell-Argumente mit Marke `<Marke>`, Ersatz-Locale, Alias und Funktion über die Login-Shell) mit `tests/unit/main/adapters/platform/unix-launch.test.ts`; `fixtures/file-watcher/rule-keeps.json` (17 Fälle) mit `tests/unit/main/ports/rule-keeps.test.ts`.
- Ticket-Änderungen: Die Konfiguration steht in `fixtures/workflow-changes/config.json` statt im Test (`defaultConfig(...)`); der Test lädt sie und schließt sie aus der Liste der Arten aus. Je Art ein Fall mit CRLF und einer mit BOM (28 neue Fälle, abgeleitet vom ersten Fall der Art mit Text-Ergebnis; BOM als `\ufeff`). Der Test, der die 14 Arten pinnt, ist unverändert.
- Abweichung vom Entwurf: Der Entwurf nennt `adapters/platform/unix.ts:38-76,135-152` und `apply-change.test.ts:24-25`; die Zeilen stimmten noch, sonst keine Abweichung. Je Bereich ein Ordner, auch bei einer einzelnen Datei; die Dateinamen sind geblieben (`path-containment/path-containment.json`).
- `npm run quality:change -- --base feature/fundament` meldet 4 Warnungen `weakened-tests` (`history`, `jsonl-reader`, `subagents`, `claude-cli`: Testfälle 13→9, 25→21, 18→12, 13→8). Das ist die statische Zählung: Die Fälle sind jetzt Zeilen in JSON-Tabellen, die `it.each` zur Laufzeit ausführt, die Gesamtzahl der Fälle steigt (4380 → 4458). Kein Fall ist weggefallen. Bitte beim Prüfen ansehen; ein Eintrag in einer Ausnahmeliste wurde nicht angelegt.
- Nach dem Rebase auf quality/29 erneut `npm run check` grün: 418 Dateien, 4509 bestanden, 15 übersprungen (die Mehrzahl kommt aus 66).
- Nicht in diesem Ticket: Die Lese- und Schreib-Konformitätstests mit `vi.mock` (Review 6.3) bleiben; die Tickets `12`, `architecture/42`, `11` u. a. nennen in ihren Texten noch die alten Pfade (Verlauf, nicht angefasst).
- 2026-12-09, Review: Alle Kriterien selbst geprüft. Unter `src/**/fixtures` liegt nichts mehr, `tests/lint/fixtures-ort.test.ts` läuft. Jede alte Zusicherung aus `claude-cli`, `history`, `jsonl-reader` und `subagents` steht als Zeile in `expected/*.json`: 15, 8, 4 und 12 Fälle, die Werte stimmen mit den alten überein und sind jetzt ganze Objekte. Die vier Warnungen `weakened-tests` zählen nur die `it`-Aufrufe statisch; es ist kein Fall weggefallen. `config.json` gleicht `defaultConfig(...)` (geprüft), die alten Fälle der Änderungen sind unverändert, je Art kamen ein Fall mit CRLF und einer mit BOM hinzu. Die Tabellen `unix-launch.json` und `rule-keeps.json` laufen. Die geänderten Tests: 22 Dateien, 571 bestanden, 5 übersprungen. `npm run check` der Welle grün (14b702b). Keine neuen Ausnahmen für Lint oder fallow.
