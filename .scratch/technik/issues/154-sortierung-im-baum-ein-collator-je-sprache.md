---
stage: build
---
# 154: Sortierung im Baum mit einem Collator je Sprache

**What to build:** Seit `131` sortiert die Oberfläche die Einträge des Baums in der Sprache der App: `tree` in `src/renderer/src/stores/explorer.ts` ruft für jeden geladenen Ordner `sortEntries(listing.entries, currentLocale())` (Zeile 47), und `sortEntries` in `src/shared/explorer.ts` baut bei jedem Aufruf einen neuen `Intl.Collator` (Zeile 110). Bei jeder Neuberechnung des Baums (neues Listing, Auf- und Zuklappen, Sprachwechsel) entsteht so ein Collator je offenem Ordner. Ein Collator ist teuer im Aufbau; je Sprache reicht einer. Danach entsteht ein Collator nur, wenn sich die Sprache ändert.

**Type:** task

**Status:** ready-for-agent

Bezug: [131](131-entscheidungen-von-explorer-und-adaptern-nach-shared.md), erstes und zweites Review (Hinweis „Collator je Sprache cachen“, nicht blockierend). Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Erst messen:** Zeit für die Neuberechnung von `tree` mit vielen offenen Ordnern (etwa 50 Ordner mit je 200 Einträgen) vorher und nachher, unter `## Comments`. Bringt es nichts Messbares, steht das dort, und das Ticket endet mit dieser Feststellung statt mit einer Änderung.
- **Wo der Collator lebt:** `src/shared` bleibt ohne Zustand auf Modulebene (ADR 0015, Entscheidungen als reine Funktionen). Darum kein Cache in `src/shared/explorer.ts`. Stattdessen nimmt `sortEntries` den Vergleich (oder den Collator) als Parameter, und der Store hält ihn in einem `computed` über `currentLocale()`: Er entsteht neu, wenn die Sprache wechselt, sonst nicht. Ein anderer Weg mit derselben Wirkung ist recht, wenn er unter `## Comments` begründet ist.
- Reihenfolge und Verhalten bleiben gleich: Ordner zuerst, dann `numeric: true` in der Sprache der App; beim Sprachwechsel sortiert der Baum neu.
- Nicht Teil davon: die anderen `localeCompare`-Aufrufe in `src` (`folders.ts`, `transcripts.ts`, `session-list.ts`, `listed-activity.ts`, `session-tree.ts`, `template-form.ts`, `assign-features.ts`) und der Vergleich der Listings per `JSON.stringify` in `src/main/explorer/watch.ts`.

## Abnahmekriterien

- [ ] Messwerte vorher und nachher unter `## Comments`.
- [ ] Ein Test zeigt, dass beim Neuberechnen des Baums ohne Sprachwechsel kein neuer Collator entsteht und nach einem Sprachwechsel genau einer.
- [ ] Die Tests zur Sortierung (`tests/unit/shared/explorer-decisions.test.ts`, `FileExplorer.test.ts`, Store-Tests des Explorers) laufen ohne geänderte Erwartungen.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus den Reviews von `131` (ein `Intl.Collator` je Ordner und Neuberechnung).
