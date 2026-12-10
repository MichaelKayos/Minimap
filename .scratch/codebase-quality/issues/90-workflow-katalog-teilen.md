# 90: Workflow-Katalog nach Bereichen teilen

**What to build:** Die Sprachkataloge `src/shared/i18n/de/workflow.ts` und `en/workflow.ts` werden nach Bereichen in mehrere Dateien geteilt, in `de` und `en` gleich, jede unter 400 Codezeilen; die Schlüssel bleiben.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.5, Größe M, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 7 im Gespräch nach Welle 5 (Sprachkataloge teilen, nicht ausnehmen); [codebase-quality/85](85-zeilen-je-datei.md) (Comments, offene Frage zu den Katalogen).

**Heute** (auf `4a1d3d96`, gezählt von ESLint): `de/workflow.ts` 946 Codezeilen (1018 mit Leerzeilen), `en/workflow.ts` 929 (941); beide sind `max-lines`-Warnungen. Je Datei ein Objekt `workflow` mit 36 Abschnitten der obersten Ebene, darunter `features` (Z. 42), `board` (145), `ticket` (225), `ticketDetails` (314), `newTicket` (329), `newBug` (353), `epic` (365), `newFeature` (465), `config` (490), `sunset` (568), `templates` (743, rund 190 Zeilen), `links` (932), `configSource` (970), `images` (998) (Zeilen in `de`). Eingebunden wird es nur über `src/shared/i18n/de/index.ts:13` und `en/index.ts:14`.

**Was:**
- Je Sprache ein Ordner `src/shared/i18n/<sprache>/workflow/` (oder Dateien `workflow-<bereich>.ts`, gleich in beiden Sprachen) nach Bereichen: Board, Ticket, Dialoge (neues Ticket, neuer Bug, neues Feature, Epic, Feature bearbeiten, Sunset), Einstellungen (`config`, `configSource`, `templates`) und was übrig bleibt (Status, Sessions, Rückgängig …).
- `workflow` setzt sich aus den Teilen zusammen; jeder Schlüssel und jeder Pfad (`m().workflow.board.…`) bleibt, wie er ist. Der Typ des Katalogs ändert sich nicht.
- `de` und `en` haben dieselben Dateien mit denselben Abschnitten.
- Kein Text ändert sich; kein Aufrufer außerhalb von `src/shared/i18n/` ändert sich.

## Abnahmekriterien

- [ ] Keine Datei unter `src/shared/i18n/` hat eine `max-lines`-Warnung; die Zahl der Warnungen sinkt um 2 (vorher und nachher im Ticket).
- [ ] `de` und `en` haben dieselben Dateien und Abschnitte; der Katalog ist Schlüssel für Schlüssel gleich wie vorher (Vergleich von `messagesFor('de')` und `messagesFor('en')` vorher/nachher, oder `tests/unit/shared/i18n/i18n.test.ts` grün ohne inhaltliche Änderung).

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (Paket 6.5): `de/workflow.ts` und `en/workflow.ts` sind je ein Ordner `workflow/` mit `board.ts` (Standardspalten, Features, Zähler, Board), `ticket.ts` (Ticket, Details, Bilder), `dialogs.ts` (neues Ticket, Bug, Epic, neues Feature, Feature bearbeiten, Sunset), `settings.ts` (config, templates, configSource, links), `session.ts` (Sessions, Status, Rückgängig, Menüs, Rest) und `index.ts`, das `workflow` per Spread zusammensetzt. `en` typisiert die Teile mit `Pick<Messages['workflow'], …>`. Keine Textänderung, die Reihenfolge der Schlüssel auf oberster Ebene ändert sich (ohne Folgen). Größte Datei: `de/workflow/settings.ts`, 314 Zeilen mit Leerzeilen.
  - Warnungen im Repo (`npm run lint`): vorher 32 (30 nachher plus die zwei Katalogdateien), nachher 30. `npx eslint src/shared/i18n`: keine Ausgabe.
  - Geprüft: `npm run typecheck` grün, `tests/unit/shared/i18n/i18n.test.ts` (7) und Lint-Tests `feste-texte`, `luecken-der-regeln` (60) grün, unverändert. Nicht geprüft: `npm run check`, E2E. Kriterien nicht abgehakt (laut Regeln).
