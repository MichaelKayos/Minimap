---
stage: verify
---

# 13: Leerer `.codex`-Ordner bleibt nach fehlgeschlagener Einrichtung

**What to build:** Schlägt das Schreiben der Projektdatei `.codex/config.toml` fehl, bleibt der leere Ordner `.codex/` zurück, den die Einrichtung angelegt hat. Die Einrichtung räumt ihn wieder weg, wenn sie ihn angelegt hat und er noch leer ist. Einen Ordner, der schon vorher da war, entfernt sie nie.

**Type:** bug

**Status:** ready-for-agent

Fund P2 aus dem Review von PR #114. Stelle: `src/main/mcp-endpoint/project/setup.ts` (`folderFor` legt den Ordner an, bevor die Datei geschrieben wird), Formate in `codex-toml.ts` (gleiches Muster für `.gemini/` in `gemini-settings.ts`). Das Ergebnis bleibt ein Grund aus der geschlossenen Menge (`ProjectSetupReason`), kein Fehler.

## Abnahmekriterien

- [x] Schlägt das Schreiben von `.codex/config.toml` fehl, nachdem die Einrichtung den Ordner `.codex/` angelegt hat, ist der Ordner danach weg; das Ergebnis trägt den Grund des Fehlschlags wie bisher.
  - Prüfung: critical · Unit-Test mit Fake-Port: Anlegen gelingt, Schreiben scheitert, Ordner fehlt danach · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/project/setup.test.ts „scheitert das Schreiben nach dem Anlegen von .codex/, ist der Ordner wieder weg; der Grund bleibt“ (`write-failed`, `removeEmptyFolder(ROOT, '.codex')`); code · `apply` in src/main/mcp-endpoint/project/setup.ts räumt nur, wenn `makeFolder` `created` meldete.
- [x] Ein schon vorhandener Ordner `.codex/` bleibt erhalten, auch wenn das Schreiben scheitert und er leer ist.
  - Prüfung: critical · Unit-Test mit vorhandenem leerem Ordner: nach dem Fehlschlag existiert er noch · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/project/setup.test.ts „ein schon vorhandener leerer Ordner .codex/ bleibt, auch wenn das Schreiben scheitert“ (`makeFolder` meldet `exists`, `removeEmptyFolder` nie gerufen).
- [x] Enthält der Ordner nach dem Fehlschlag etwas, wird er nicht entfernt (kein rekursives Löschen).
  - Prüfung: standard · Unit-Test mit einer Datei im Ordner · manual
  - Beleg: test · tests/unit/main/adapters/node-files/text-files.test.ts „removeEmptyFolder löscht nur einen leeren Ordner, nie seinen Inhalt“ (echter Temp-Ordner mit Datei: `exists`, Datei bleibt) und „… löscht keinen Verweis auf einen leeren Ordner, auch keine Junction“; tests/unit/main/mcp-endpoint/project/setup.test.ts „liegt nach dem Fehlschlag etwas im Ordner, bleibt er; gelöscht wird nie rekursiv“; code · Die Einrichtung bekommt nur `removeEmptyFolder` (`rmdir`), kein `remove`.
- [x] Dasselbe gilt für `.gemini/`, wo das gleiche Muster gilt.
  - Prüfung: standard · Unit-Test wie oben für `.gemini/settings.json` · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/project/setup.test.ts dieselben Fälle je für `.gemini/settings.json` (`it.for` über `.codex` und `.gemini`).
- [x] Schlägt das Aufräumen selbst fehl, bleibt der erste Grund das Ergebnis; es wird nichts geworfen.
  - Prüfung: standard · Unit-Test mit scheiterndem Löschen · manual
  - Beleg: test · tests/unit/main/mcp-endpoint/project/setup.test.ts „scheitert das Aufräumen selbst, bleibt der erste Grund das Ergebnis“ (`removeEmptyFolder` → `denied`, Ergebnis `write-failed`).

## Comments

- 2026-12-18, Umsetzung: Neue Methode `removeEmptyFolder` im Port der Umgebungsdateien (`rmdir`, nie rekursiv, kein Verweis; `exists`, wenn etwas darin liegt), Adapter in `adapters/node-files/` (`entries.ts`, `write.ts`), im Speicher-Fake `unsupported` (der Fake kennt keine leeren Ordner; keine Konformitätssuite für Ordner). `folderFor` in `setup.ts` meldet den eben angelegten Ordner; scheitert `write`, räumt `apply` ihn weg und gibt den Grund des Schreibens zurück. Lokal grün: `tests/unit/main/mcp-endpoint`, `tests/unit/main/adapters/node-files`, `tests/unit/main/ipc/routes/mcp-project.test.ts`, `tsc -p tsconfig.node.json`, oxlint/ESLint/oxfmt der berührten Dateien, Lint-Tests `grenzen`, `ergebnisformen`, `marken-an-raendern`, `kein-zustand-auf-modulebene`, `npm run quality:change -- --base 52213db23` ohne neuen Fund. CI des Pushs steht noch aus.
- 2026-12-18, nach dem Review: `removeEmptyFolder` steht jetzt in der Konformitätssuite (`fixtures/files/conformance-cases.json`: `removed`, `missing`, `exists`, `not-a-file`, `outside`, Verweis auf einen leeren Ordner); der Node-Adapter besteht sie, `memoryFiles` bietet die Methode nicht an (`MEMORY_FILES_METHODS`) und läuft die Fälle darum nicht.
- 2026-12-18: Die Haken oben warten auf den grünen CI-Lauf des gepushten Commits; bis dahin stehen sie unter Vorbehalt (nicht zurückgenommen).

- 2026-12-18: CI grün auf c30e56fa1 (PR #116, Lauf 50395788299: Unit-Tests, ESLint, Coverage und fallow, E2E Linux 3/3 und weitere Stufen, Windows, macOS). Die Haken stehen damit.
