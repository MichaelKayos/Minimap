---
stage: verify
---
# 134: ADR: der Hauptprozess als dünne Schicht für Ein- und Ausgabe

**What to build:** Die Leitregel des Umbaus (Entscheidungen in TypeScript unter `src/shared`, der Hauptprozess liest, schreibt, beobachtet und startet hinter Ports mit JSON-Signaturen, je Port sprachneutrale Fixtures) steht nur in einem Review. Sie wird ein ADR.

**Type:** task

**Status:** ready-for-agent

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
