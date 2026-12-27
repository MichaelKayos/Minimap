# 02: Kein Zustand auf Modulebene in `src/shared`

**What to build:** Die gescheiterten Verknüpfungen von Sessions und Tickets wandern aus der `Map` auf Modulebene in eine Fabrikfunktion, die der Zusammenbau einmal baut, und die Regeln `moduleState` und `moduleSetter` gelten auch für `src/shared`.

**Type:** task

**Status:** needs-triage

## Befund

- `src/shared/workflow/pending-links.ts:14` hält `byEnvironment` als `new Map` auf Modulebene. Die Route liest und schreibt sie direkt (`src/main/ipc/routes/workflow.ts:427-431`). Zwei Aufrufe von `compose` teilen damit den Stand, und der Test der Route muss das Modul mocken (`tests/unit/main/ipc/routes/workflow.test.ts:57`).
- Die Regel `moduleState` gilt nur für `src/main/**` (`eslint.config.js:351`). ADR 0015 verspricht „außerhalb der Adapter“ (`docs/adr/0015-hauptprozess-als-duenne-schicht.md:9`); `src/shared` läuft aber im Hauptprozess mit und fällt durch.
- Weitere Treffer, sobald die Regel `src/shared` erfasst: `src/shared/util/timing.ts:16` (`let` mit dem Setter `collectTimings`, `:18`), `src/shared/i18n/current.ts:10` (Sprache des Prozesses, bewusst), Konstanten als `new Set` in `src/shared/workflow/prompt.ts:111`, `src/shared/git/ref-name.ts:11`, `src/shared/terminal/shell-program.ts:28`.
- Folgt auf `architecture/94`, das den Hauptprozess abdeckte; keine Doppelung.

## Abnahmekriterien

- [ ] `pending-links.ts` hat keinen Zustand mehr; eine Fabrikfunktion (etwa `createPendingLinks`) im Hauptprozess hält ihn, der Zusammenbau baut sie einmal und reicht sie an die Route.
  - Prüfung: standard · Zwei Zusammenbauten im Test sehen getrennte Verknüpfungen, der Test der Route kommt ohne `vi.mock` des Moduls aus · manual
- [ ] `moduleState` und `moduleSetter` gelten für `src/shared/**`; jede verbleibende Ausnahme (etwa `i18n/current.ts`, `util/timing.ts`) steht mit Begründung in `eslint.config.js`.
  - Prüfung: standard · Eine Probe mit `let` und `new Map` unter `src/shared` scheitert in `tests/lint/kein-zustand-auf-modulebene.test.ts` · manual
- [ ] Nur gelesene Konstanten stehen als Liste oder Objekt statt als `Set`, wo die Regel sie trifft.
  - Prüfung: standard · ESLint ohne neue Unterdrückung · manual
- [ ] ADR 0015 und `docs/architecture.md` nennen den neuen Geltungsbereich.
  - Prüfung: standard · Text stimmt mit `eslint.config.js` überein · manual

## Comments
