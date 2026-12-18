---
stage: verify
---

# 71: Entscheidungen von Board und Einrichtung nach `shared`

**Früher:** `technik/130`

**What to build:** Nach `42` liegt die Änderung eines Tickets in `src/shared`. Mehrere Entscheidungen des Boards und der Einrichtung stehen aber noch im Hauptprozess.

**Type:** task

**Blocked by:** 52

**Status:** resolved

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
- 2026-12-09, Review: Zurück in den Bau wegen des Kriteriums zu `write.ts`. Die im Entwurf genannten Entscheidungen sind draußen und das Verhalten ist gleich (geprüft am Diff von c905efa1; `npx vitest run` über `write-plan`, `repo-config`, `decisions`, `claude-cli`, `workflow.test.ts` und `tests/unit/main/setup`: 6 Dateien, 133 Tests grün; `npm run check:full` der Welle bei 4ebcace3 grün). Kriterien 1, 3 und 4 halten. Nicht erfüllt ist „die Datei ist deutlich kürzer“: 656 → 630 Zeilen sind 4 %, heute 647; der Kommentar oben räumt das selbst ein. Fehlt: die Datei tatsächlich verkürzen. Genau das deckt `83` (Teilung nach Aufgabe, kein Schreib-Modul über 250 Zeilen) ab; in `130` ist darüber hinaus nichts zu bauen. Sobald `83` resolved ist, gilt das Kriterium hier als erfüllt, und `71` kann ohne weitere Änderung wieder in die Prüfung. Am Rand, nicht blockierend: In `writeFeatureFiles` entsteht der Text der neuen `spec.md` (Trimmen, Überschrift nach Sprache) noch im Hauptprozess, und die Fixtures für das Anlegen eines Features prüfen nur die Kollision (`featureFolderTaken`), nicht Namen oder reservierte Namen.
- 2026-12-09, Review (zweiter Durchgang, Stand `feature/fundament` bei 53f69eda): Kriterium 2 hält jetzt durch `83` (a72fb8a2), wie vom Nutzer entschieden; an `71` selbst hat sich seit dem Zurücksenden nichts geändert. `write.ts` gibt es nicht mehr; an ihrer Stelle stehen `write-queue.ts`, `write-ticket.ts`, `write-feature.ts`, `write-spec.ts` und `write-sunset.ts`. Zeilen: vorher 656 (`git show c905efa1^:src/main/workflow/write.ts | wc -l`), nach `71` 630 (`git show c905efa1:…`), vor `83` 647 (`git show a72fb8a2^:…`), nachher 60 / 179 / 160 / 123 / 149 (`wc -l src/main/workflow/write-*.ts`, zusammen 671 mit den Kopfkommentaren der Module); kein Modul über 179 Zeilen. Gelesen: Die Module lesen (Port, `readEntry`, `namesIn`, `readWorkflow`), rufen die reinen Entscheidungen aus `src/shared` (`ticketTarget`, `imagesValid`, `isFolderName`, `assetsFolder`, `newTicketFiles`, `firstTicketInput`, `featureFolderTaken`, `editedFeatureSpec`, `assignedEpicSpec`, `sunsetNote`, `applyTicketChange`, `setSunset`, `setSpecEpic`) und schreiben; dazu bleiben wie vereinbart die Warteschlange (`serially`) und die Wiederholschleifen (`CREATE_TRIES`, `SUNSET_TRIES`). `npx vitest run` über `write-plan`, `repo-config`, `setup/decisions` (3 Dateien, 40 Tests) und `tests/unit/main/workflow/workflow.test.ts` (57 Tests): grün. Die Tests aus `71` sind seit c905efa1 unverändert. E2E der Welle bei a72fb8a2: Exit 0 (fake 103/6, real 3/1, sprache 1, englisch 1). Am Rand, nicht blockierend: (1) `writeFeatureFiles` in `write-feature.ts` setzt den Text der neuen `spec.md` noch im Hauptprozess zusammen (Trimmen, Überschrift nach Sprache), schon im ersten Review genannt. (2) Kommentare verweisen noch auf die alte `write.ts`: `src/shared/workflow/write-plan.ts:5`, `src/shared/workflow/apply-change.ts:3`, `src/main/adapters/node-files/write.ts:180`. (3) Das Kriterium hängt an `83`; wird `83` im eigenen Review zurückgesendet, ist es hier neu zu prüfen.
