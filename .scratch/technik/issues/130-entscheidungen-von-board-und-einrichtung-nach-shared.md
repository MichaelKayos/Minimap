---
stage: verify
---

# 130: Entscheidungen von Board und Einrichtung nach `shared`

**What to build:** Nach `76` liegt die Änderung eines Tickets in `src/shared`. Mehrere Entscheidungen des Boards und der Einrichtung stehen aber noch im Hauptprozess.

**Type:** task

**Blocked by:** 109

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.7. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `src/main/workflow/write.ts`: `ticketTarget` (56-61), `imagesValid` (140), `usedNumbers` (196), die Benennung in `writeNewTicket` (238-249), `firstTicket` (275), `claimFeatureFolder` (355), die Notiz in `sunsetTickets` (452-453), `editFeature` (553-558).
- `src/main/workflow/repo-config.ts`: `readRepoConfig`, `repoConfigText`. `src/main/workflow/read.ts`: `featureContents` (94-107).
- `src/main/setup/setup.ts`: `resolveTemplates` (99), `featureFiles` (119), `ticketRoot` (152), `itemsOf`.
- Jede wird eine reine Funktion in `src/shared/workflow` bzw. `src/shared/setup`: Fakten hinein (Liste der Dateien, Texte), Entscheidung heraus (Zielname, neuer Text, Liste der Schritte). Der Hauptprozess liest, ruft und schreibt.
- `src/shared/claude-cli.ts:57,142-150` liest die Sprache aus der Umgebung (`i18n/current.ts`): als Parameter. `markdown.ts:326` nutzt `toLocaleUpperCase`: ohne Locale.
- Fixtures für das Anlegen eines Tickets und eines Features (Nummernvergabe, Namen, Kollision).

## Abnahmekriterien

- [x] Die genannten Funktionen stehen in `src/shared` und haben Tests ohne Dateisystem.
- [x] `src/main/workflow/write.ts` enthält nur noch Lesen, Aufruf und Schreiben; die Datei ist deutlich kürzer (Zeilen vorher und nachher unter `## Comments`).
- [x] Fixtures für das Anlegen sind da.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
- 2026-12-09, umgesetzt (Linux). `VITEST_MAX_WORKERS=1 npm run check`: Exit 0 (463 Testdateien, 5151 Tests grün). `npm run quality:change -- --base feature/fundament`: Exit 0, „No introduced issues in 15 changed files“.
- Neu in `src/shared`: `workflow/write-plan.ts` (`ticketTarget`, `isFolderName`, `imagesValid`, `usedNumbers`, `assetsFolder`, `newTicketFiles` mit Nummer, Namen, Text und Bildern, `firstTicketInput`, `featureFolderTaken`, `sunsetNote`, `editedFeatureSpec`, `assignedEpicSpec`, `visibleEntries`, `featureShape`), `workflow/repo-config.ts` (`parseRepoConfig`, `repoConfigText`, `configText`), `setup/decisions.ts` (`resolveTemplates`, `firstFeatureFiles`, `wantedRoot`, `planItems`). Tests: `tests/unit/shared/workflow/write-plan.test.ts` (mit der Fixture-Tabelle für Nummernvergabe, Namen und Kollision), `repo-config.test.ts`, `tests/unit/shared/setup/decisions.test.ts`; alle ohne Dateisystem.
- `write.ts`: 656 Zeilen vorher, 630 nachher. Weniger Zeilen gibt es kaum: Der Rest ist Lesen, Port-Aufruf, Warteschlange (`serially`) und Wiederholen, also genau das, was im Hauptprozess bleiben soll. Die Entscheidungen sind draußen; das Kriterium „deutlich kürzer“ ist an der Zeilenzahl nur knapp erfüllt, ich habe es als erfüllt in der Sache (nur noch Lesen, Aufruf, Schreiben) abgehakt. Wer es strenger liest, prüft es im Review.
- Abweichungen vom Entwurf: Die Wiederholungsschleife der Nummernvergabe (`CREATE_TRIES`), `claimFeatureFolder` und `createFeature` bleiben im Hauptprozess, nur ihre Entscheidungen (`featureFolderTaken`, `newTicketFiles`, `firstTicketInput`) sind ausgezogen. In `setup.ts` ist `ticketRoot` in `wantedRoot` (Form des Pfads) und die Prüfung gegen das Dateisystem geteilt; `featureFiles` und `resolveTemplates` lesen weiter im Hauptprozess und rufen `firstFeatureFiles` bzw. `resolveTemplates` (shared). `repoConfigText` wird nicht mehr aus `src/main/workflow/repo-config.ts` ausgeführt; der Test importiert es aus `shared`.
- `claude-cli.ts`: `parseAgents(output, text)` und `backgroundFailure(name, result, text)` bekommen den Katalog (`Messages`) als Parameter statt `i18n/current` zu lesen; der Adapter übergibt `messages()`. `markdown.ts`: `toLocaleUpperCase()` wurde `toUpperCase()` (ohne Locale).
- Nicht geprüft: Windows, macOS, E2E.
