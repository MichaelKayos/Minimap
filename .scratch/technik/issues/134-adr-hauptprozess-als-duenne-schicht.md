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

- [ ] Der ADR liegt unter `docs/adr/` mit der nächsten freien Nummer.
- [ ] `docs/review/spec.md` oder `CLAUDE.md` verweist darauf.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 8.
