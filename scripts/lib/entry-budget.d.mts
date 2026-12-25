// Typen für tests/unit/scripts/entry-budget.test.ts (tsc liest .mjs ohne allowJs nicht).
export interface EntryBudget {
  eagerBytes: number
  tolerance: number
  forbiddenPackages: string[]
  /** Eigene Module, die nie im Einstieg stehen, ab der Wurzel. */
  forbiddenModules: string[]
  /** Texte der Startseite: Pfade unter `src/shared/i18n/de/` und `en/`, ohne Sprache. */
  startTexts: string[]
}
export declare function entryBudgetProblems(
  report:
    | {
        entry: string
        eagerBytes: number
        eagerPackages: string[]
        eagerModules: string[]
        eagerSource: { texts: number; code: number }
      }
    | undefined,
  budget: EntryBudget
): string[]
