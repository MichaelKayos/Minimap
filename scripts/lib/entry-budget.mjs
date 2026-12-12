// Budget für den Einstieg der Oberfläche (technik/142, codebase-quality/74): Was vor dem ersten Bild
// geladen wird, soll nicht unbemerkt wachsen. Gemessen wird der gebaute Einstieg (out/renderer, Bericht von
// scripts/quality/entry-report.mjs), nicht der Quelltext.

/**
 * Die Verstöße des Einstiegs gegen das Budget; leer: eingehalten.
 * `report`: der Bericht des Einstiegs `index` (`eagerBytes`, `eagerPackages`).
 * `budget`: `eagerBytes` (Stand beim Festlegen), `tolerance` (Anteil darüber), `forbiddenPackages`.
 */
export function entryBudgetProblems(report, budget) {
  if (!report) return ['Der Bericht über den Einstieg der Oberfläche fehlt (npm run build).']
  const problems = []
  const limit = Math.floor(budget.eagerBytes * (1 + budget.tolerance))
  if (report.eagerBytes > limit) {
    problems.push(
      `${report.entry}: ${report.eagerBytes} Bytes laden vor dem ersten Bild, erlaubt sind ${limit} ` +
        `(${budget.eagerBytes} plus ${budget.tolerance * 100} %). Größere Teile per import() nachladen ` +
        'oder, wenn der Zuwachs gewollt ist, scripts/quality/entry-budget.json anheben.'
    )
  }
  const eager = new Set(report.eagerPackages)
  for (const name of budget.forbiddenPackages) {
    if (eager.has(name)) problems.push(`${report.entry}: ${name} lädt vor dem ersten Bild; es gehört hinter import().`)
  }
  return problems
}
