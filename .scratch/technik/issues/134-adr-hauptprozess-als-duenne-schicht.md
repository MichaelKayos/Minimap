---
stage: verify
---
# 134: ADR: der Hauptprozess als dünne Schicht für Ein- und Ausgabe

**What to build:** Die Leitregel des Umbaus (Entscheidungen in TypeScript unter `src/shared`, der Hauptprozess liest, schreibt, beobachtet und startet hinter Ports mit JSON-Signaturen, je Port sprachneutrale Fixtures) steht nur in einem Review. Sie wird ein ADR.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 8. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Nach `docs/agents/domain.md` und dem Muster der vorhandenen ADRs (deutsch, kurz): Entscheidung, Grund, Folgen.
- Grund: Ein Wechsel des Backends (ADR 0001 gilt weiter) wird ein Tausch; unabhängig davon sind reine Funktionen mit Tabellen leichter zu prüfen. Beleg von außen: Obsidian führt eine Codebasis über `DataAdapter` auf Electron und Capacitor (Review 5.1).
- Folgen: was in `src/shared` gehört und was nicht (keine Zeit, keine Umgebung, kein Node), wann ein Port entsteht, wo Fixtures liegen, dass ein Port über den Zusammenbau kommt.
- `GLOSSARY.md`: „Port“, „Adapter“, „Naht“ nur ergänzen, wenn sie fehlen.

## Abnahmekriterien

- [x] Der ADR liegt unter `docs/adr/` mit der nächsten freien Nummer.
- [x] `docs/review/spec.md` oder `CLAUDE.md` verweist darauf.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 8.
- 2026-12-09, umgesetzt als [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md) (`docs/adr/0015-hauptprozess-als-duenne-schicht.md`). Verweis aus `docs/review/spec.md`, Abschnitt 5. `Naht` in `GLOSSARY.md` ergänzt; `Port`, `Adapter`, `Zusammenbau` gab es schon.
- 2026-12-09, `npm run check` mit `VITEST_MAX_WORKERS=1`: Exit-Code 0.
- 2026-12-09, `npm run quality:change -- --base feature/fundament`: keine Befunde in den 3 geänderten Dateien, Exit 0. Ohne `--base` (gegen `main`) meldet fallow 49 Komplexitäts- und 39 Risiko-Befunde aus dem Branch-Unterschied zu `main`, nicht aus dieser Änderung; der Branch baut auf `feature/fundament`.
- Abweichung vom Entwurf: Die Ports nehmen und geben keine reinen JSON-Werte allein. Ausnahmen sind `Uint8Array` (`FileBytes` in `src/main/ports/environment-files.ts`), Rückrufe für Ereignisse und `Disposable`. Der ADR beschreibt das so.
- Nicht geprüft: Der ADR beschreibt den Stand auf diesem Branch. Die Punkte aus der Review, Abschnitt 4.7, die noch in `main` liegen (`readRepoConfig`, `workflowConfigState`, `Intl.Collator` im Explorer), sind im ADR als offen genannt, nicht gelöst.
- 2026-12-09, Review: Der ADR 0015 enthält eine Aussage, die der Code widerlegt; erstes Kriterium daher offen (Datei und Nummer stimmen, der Inhalt nicht). Fehlt:
  1. Abschnitt „Was in `src/shared` gehört“: „keine Zeit: kein `Date.now` und kein `setTimeout`“ gilt nicht und wird von keinem Werkzeug geprüft. `src/shared/collect.ts` (`setTimeout`), `screen-settle.ts` (`setTimeout`, `clearTimeout`), `terminal-output.ts` (`setTimeout` in `set:`) und `timing.ts` (`Date.now`) nutzen sie. Entweder den ADR auf das Gemeinte kürzen (Entscheidungsfunktionen wie `terminal-lifecycle.ts` und `write-plan.ts` lesen keine Uhr; Zeitgeber in `shared` sind ausdrücklich benannte Hilfen, die Zeit kommt als Parameter oder die Uhr ist austauschbar) oder die Zeit in diesen Dateien hinter einen Parameter legen. Nicht als bestehende Regel behaupten, wenn sie nicht geprüft wird.
  2. Abschnitt „Stand“: „Noch nicht in `src/shared`: … die Sortierung der Einträge des Explorers mit `Intl.Collator` in `src/main/explorer/entries.ts`“ ist seit technik/131 überholt (`sortEntries` in `src/shared/explorer.ts`, `entries.ts` liefert unsortiert). Streichen und technik/131 unter „umgesetzt“ nennen. Auch technik/132 (`src/shared/frontmatter.ts`, `text-shape.ts`) prüfen, ob es dort hingehört.
  Geprüft und stimmig: alle verlinkten Pfade, `compose(parts, shell)` in `src/main/app/compose.ts` mit `Disposable`, Deckel 29 in `tests/lint/zustand-auf-modulebene.test.ts`, Regeln für `node:fs`/`node:child_process`/`node-pty`/`electron` in `eslint.config.js`, Importrichtung in `.fallowrc.jsonc`, `fixtures-ort.test.ts`, Leitlinien 3 und 5 und Abschnitt 2.3 in `docs/review/spec.md`, Glossar „Naht“, Verweis in `spec.md` Abschnitt 5. Keine Lockerungen, keine neuen Unterdrückungen. Wellenlauf bei 4ebcace3 mit Exit 0 (`npm run check`-Kriterium hält).
- 2026-12-09, behoben (Review-Punkte 1 und 2): Im ADR 0015 steht jetzt, dass keine Zeit für die entscheidenden Funktionen gilt (`terminal-lifecycle.ts`, `workflow/write-plan.ts`), und die Zeit-Helfer in `shared` sind namentlich als Ausnahme genannt (`collect.ts`, `screen-settle.ts`, `terminal-output.ts`, `timing.ts`); zugleich wird gesagt, dass kein Werkzeug die Regel prüft. Die Sortierung des Explorers (`sortEntries` in `src/shared/explorer.ts`, technik/131) und die Hilfen `src/shared/frontmatter.ts` und `src/shared/text-shape.ts` (technik/132) stehen unter „umgesetzt“; der `Intl.Collator`-Punkt ist aus „noch nicht“ gestrichen. Jede Aussage gegen `grep` im Code geprüft. `npm run check` mit `VITEST_MAX_WORKERS=1`: Exit 0 (zwei Läufe brachen durch Speichermangel ab, Exit 137, ein Lauf hatte einen Zeitlimit-Fehler in `workflow-notices.test.ts`; der dritte Lauf war grün).
- 2026-12-09, Review (zweite Runde): Zeitregel und „Stand“ im ADR 0015 gegen den Code geprüft: nur `collect.ts`, `screen-settle.ts`, `terminal-output.ts` und `timing.ts` nutzen Zeit in `src/shared`, genau die im ADR genannten; `terminal-lifecycle.ts` und `workflow/write-plan.ts` nutzen keine. `sortEntries` in `src/shared/explorer.ts`, `frontmatter.ts`, `text-shape.ts` und `src/shared/workflow/repo-config.ts` vorhanden; `entries.ts` liefert unsortiert; `readRepoConfig` liegt noch in `src/main`. Der Commit ändert nur ADR und Ticket. Alle Kriterien halten.
