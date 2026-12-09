---
stage: build
---
# 155: Ein Listing gilt unabhängig von der Lesereihenfolge als gleich

**What to build:** Die Ordnerbeobachtung in `src/main/explorer/watch.ts` schickt ein neues `explorer.listing` nur, wenn sich der Stand geändert hat: Sie vergleicht `JSON.stringify(listing)` mit dem zuletzt gesendeten Text (Zeilen 124–128). Seit `131` liefert `readEntries` die Einträge unsortiert, in der Reihenfolge des Dateisystems; sortiert wird erst in der Oberfläche. Liest das Dateisystem denselben Ordner einmal in anderer Reihenfolge (nach Umbenennen, Löschen und Anlegen, je nach Dateisystem), ist der Text ein anderer, obwohl der Inhalt gleich ist, und die Oberfläche bekommt ein überflüssiges Listing und baut den Baum neu. Das ist harmlos, aber nicht gemessen. Danach hängt die Entscheidung „hat sich etwas geändert“ nur vom Inhalt ab.

**Type:** task

**Status:** ready-for-agent

Bezug: [131](131-entscheidungen-von-explorer-und-adaptern-nach-shared.md), Kommentar der Umsetzung und beide Reviews (Hinweis „vor dem Vergleich nach Codepunkt sortieren“, nicht blockierend). Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Erst nachstellen:** ein Test mit dem Fake der Dateien, der denselben Ordner zweimal in verschiedener Reihenfolge liefert; heute gehen zwei Listings hinaus. Lässt sich das mit dem Fake nicht ausdrücken, steht unter `## Comments`, warum.
- **Die Entscheidung ist rein:** eine Funktion in `src/shared/explorer.ts`, etwa `sameListing(a, b)` oder ein stabiler Schlüssel je Listing, die die Einträge nach Codepunkt des Namens ordnet (ohne `Intl`, ohne Sprache) und dann vergleicht. `watch.ts` ruft sie und hält nur den letzten gesendeten Stand. Tabelle der Fälle im Test: gleiche Einträge in anderer Reihenfolge, ein Eintrag mehr, ein geänderter Eintrag (Art, Größe oder was ein Eintrag sonst trägt), leerer Ordner, Fehlerstand.
- Was hinausgeht, bleibt unsortiert wie heute; die Oberfläche sortiert weiter mit `sortEntries` in der Sprache der App.
- Nicht Teil davon: die Sortierung in der Oberfläche (`154`), der Zähler `revision` in `explorer.listing` (`149`). Läuft `149` vorher, zählt `revision` nur, wenn ein Listing wirklich hinausgeht.

## Abnahmekriterien

- [ ] Ein Test zeigt: Derselbe Inhalt in anderer Lesereihenfolge schickt kein zweites Listing; ein geänderter Inhalt schickt eins. Er schlug vor der Änderung fehl.
- [ ] Die Entscheidung liegt als reine Funktion in `src/shared` und hat eine Tabelle von Fällen.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `131` (Vergleich der Listings per `JSON.stringify`, seit die Einträge unsortiert kommen).
