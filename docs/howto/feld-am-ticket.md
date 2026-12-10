# Feld am Ticket

Ein Ticket ist eine Markdown-Datei unter `.scratch/`; gelesen und geändert wird es in `src/shared/workflow/`, der Hauptprozess liest und schreibt nur die Datei. Die Form des Tickets steht zweimal: Typ `Ticket` und Schema `ticket` im Vertrag.

Beispiele: `sunsetFrom` aus dem Frontmatter `sunset_from` (vorhandene Stelle: Typ, Leser, Schema, `src/shared/workflow/board.ts`); Typ `bug` (Commit f8cc9562, Pfade seitdem verschoben).

## Nur lesen und zeigen, Dateien in dieser Reihenfolge

1. Typ: Feld in `Ticket` in `src/shared/workflow/model.ts`.
2. Leser: `readTicket` in `src/shared/workflow/markdown.ts`, aus dem Frontmatter mit `field('schluessel')`, alte Form im Text mit `legacyField`.
3. Vertrag: Feld im Schema `ticket` in `src/shared/contract/workflow.ts`. Fehlt es, meldet der Übersetzer es über `schemaOf<PublishedWorkflowSnapshot>`.
4. Anzeige: die Komponente unter `src/renderer/src/components/workflow/`, etwa `src/renderer/src/components/workflow/TicketState.vue`; Logik dazu als reines Modul in `src/renderer/src/workflow/` (etwa `src/renderer/src/workflow/ticket-state.ts`), nicht als `.ts` unter `components/`.
5. Texte: `src/shared/i18n/de/workflow.ts` und `src/shared/i18n/en/workflow.ts`.
6. Soll das Feld in den Prompt einer Session: `src/shared/workflow/prompt.ts`.

## Auch ändern

7. Änderung als Fall in `TicketChange` in `src/shared/workflow/model.ts` und im Schema `change` in `src/shared/contract/workflow.ts`.
8. Anwenden: in `src/shared/workflow/apply-change.ts` ein Eintrag in der Tabelle der Änderungen (reine Funktion auf dem Text) und ein Fall in `factsNeeded`.
9. Fälle als JSON: neue Datei unter `fixtures/workflow-changes/` (Vorbild `fixtures/workflow-changes/stage.json`); `tests/unit/shared/workflow/apply-change.test.ts` liest alle Dateien dort.
10. Store: Aufruf `update(path, { kind: …, … })` in `src/renderer/src/stores/workflow-writes.ts`; die Komponente ruft den Store.

Im Hauptprozess ist nichts zu ändern: Die Anfrage `workflow.update` wendet jede Änderung gleich an (`writeTicket` in `src/main/workflow/write-ticket.ts`, ein Aufruf von `update` des Datei-Ports gegen den Stand der Oberfläche). Nur neue Fakten aus der Umgebung (wie `featureSunset`) brauchen dort `gatherFacts`.

## Testdaten

Ist das Feld Pflicht, scheitert `npm run typecheck` an jedem vollständigen Ticket in den Tests: `tests/unit/builders.ts`, `tests/web/sample-data.ts` und 15 weitere Testdateien mit vollständigen Tickets (`grep -rl "resolvedFrom: ''" tests` findet alle 17). Ein optionales Feld (`feld?: …`) erspart das.

## Tests

- Leser: `tests/unit/shared/workflow/markdown.test.ts`.
- Anzeige: Komponente unter `tests/unit/renderer/src/components/workflow/`.

Dateien im Quelltext: 6 (lesen und zeigen, Schritte 1 bis 5, Texte zweifach) bis 10 (dazu Prompt, `src/shared/workflow/apply-change.ts`, Fixture, Store), dazu bis zu 17 Dateien mit Testdaten, wenn das Feld Pflicht ist.
