---
stage: verify
---
# 26: Ein Listing gilt unabhängig von der Lesereihenfolge als gleich

**Früher:** `technik/155`

**What to build:** Die Ordnerbeobachtung in `src/main/explorer/watch.ts` schickt ein neues `explorer.listing` nur, wenn sich der Stand geändert hat: Sie vergleicht `JSON.stringify(listing)` mit dem zuletzt gesendeten Text (Zeilen 124–128). Seit `architecture/72` liefert `readEntries` die Einträge unsortiert, in der Reihenfolge des Dateisystems; sortiert wird erst in der Oberfläche. Liest das Dateisystem denselben Ordner einmal in anderer Reihenfolge (nach Umbenennen, Löschen und Anlegen, je nach Dateisystem), ist der Text ein anderer, obwohl der Inhalt gleich ist, und die Oberfläche bekommt ein überflüssiges Listing und baut den Baum neu. Das ist harmlos, aber nicht gemessen. Danach hängt die Entscheidung „hat sich etwas geändert“ nur vom Inhalt ab.

**Type:** task

**Status:** resolved

Bezug: [131](../../architecture/issues/72-entscheidungen-von-explorer-und-adaptern-nach-shared.md), Kommentar der Umsetzung und beide Reviews (Hinweis „vor dem Vergleich nach Codepunkt sortieren“, nicht blockierend). Plan: [Fundament](../../architecture/specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Erst nachstellen:** ein Test mit dem Fake der Dateien, der denselben Ordner zweimal in verschiedener Reihenfolge liefert; heute gehen zwei Listings hinaus. Lässt sich das mit dem Fake nicht ausdrücken, steht unter `## Comments`, warum.
- **Die Entscheidung ist rein:** eine Funktion in `src/shared/explorer.ts`, etwa `sameListing(a, b)` oder ein stabiler Schlüssel je Listing, die die Einträge nach Codepunkt des Namens ordnet (ohne `Intl`, ohne Sprache) und dann vergleicht. `watch.ts` ruft sie und hält nur den letzten gesendeten Stand. Tabelle der Fälle im Test: gleiche Einträge in anderer Reihenfolge, ein Eintrag mehr, ein geänderter Eintrag (Art, Größe oder was ein Eintrag sonst trägt), leerer Ordner, Fehlerstand.
- Was hinausgeht, bleibt unsortiert wie heute; die Oberfläche sortiert weiter mit `sortEntries` in der Sprache der App.
- Nicht Teil davon: die Sortierung in der Oberfläche (`user-interface/09`), der Zähler `revision` in `explorer.listing` (`architecture/82`). Läuft `architecture/82` vorher, zählt `revision` nur, wenn ein Listing wirklich hinausgeht.

## Abnahmekriterien

- [x] Ein Test zeigt: Derselbe Inhalt in anderer Lesereihenfolge schickt kein zweites Listing; ein geänderter Inhalt schickt eins. Er schlug vor der Änderung fehl.
- [x] Die Entscheidung liegt als reine Funktion in `src/shared` und hat eine Tabelle von Fällen.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `architecture/72` (Vergleich der Listings per `JSON.stringify`, seit die Einträge unsortiert kommen).
- 2026-12-09, umgesetzt: `sameListing(a, b)` in `src/shared/explorer.ts` (rein, ohne `Intl`, ordnet die Einträge nach Name in Code-Einheiten, ignoriert `revision`); `FolderView` in `watch.ts` hält den zuletzt gesendeten Stand als Objekt statt als JSON-Text und ruft sie. `revision` zählt weiter nur in `publish`, also nur für ein Listing, das wirklich hinausgeht. Tabelle der Fälle in `tests/unit/shared/explorer-decisions.test.ts`; der Test mit umgekehrter Lesereihenfolge (Hülle um `environmentFiles.list`) in `tests/unit/main/explorer/watch.test.ts` schlug vor der Änderung fehl (zwei Listings). `VITEST_MAX_WORKERS=1 npm run check` Exit 0; `npm run quality:change -- --base feature/fundament`: „No issues in 4 changed files“. Abweichung: „Codepunkt“ im Entwurf ist hier Reihenfolge der UTF-16-Code-Einheiten (`<`); für den Vergleich genügt jede feste Ordnung. Nur unter Linux geprüft, nichts für Windows oder macOS, kein E2E.
