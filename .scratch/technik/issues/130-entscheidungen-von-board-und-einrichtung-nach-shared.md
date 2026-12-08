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

- [ ] Die genannten Funktionen stehen in `src/shared` und haben Tests ohne Dateisystem.
- [ ] `src/main/workflow/write.ts` enthält nur noch Lesen, Aufruf und Schreiben; die Datei ist deutlich kürzer (Zeilen vorher und nachher unter `## Comments`).
- [ ] Fixtures für das Anlegen sind da.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.7.
