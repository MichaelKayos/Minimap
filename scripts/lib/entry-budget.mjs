// Budget für den Einstieg der Oberfläche (performance/02, quality/33): Was vor dem ersten Bild
// geladen wird, soll nicht unbemerkt wachsen. Gemessen wird der gebaute Einstieg (out/renderer, Bericht von
// scripts/quality/entry-report.mjs), nicht der Quelltext.

/**
 * Schrittweite des Budgets (performance/07). Der Wert ist immer ein Vielfaches davon: Heben zwei Branches ihn
 * unabhängig voneinander an, tragen sie meist dieselbe Stufe ein, und Git vereint gleiche Zeilen ohne Konflikt.
 */
const BUDGET_STEP = 25_000

const limitOf = (eagerBytes, tolerance) => Math.floor(eagerBytes * (1 + tolerance))

/** Die kleinste Stufe, deren Grenze samt Toleranz `bytes` fasst. */
function stepFor(bytes, tolerance) {
  let step = BUDGET_STEP
  while (limitOf(step, tolerance) < bytes) step += BUDGET_STEP
  return step
}

/**
 * Die Verstöße des Einstiegs gegen das Budget; leer: eingehalten.
 * `report`: der Bericht des Einstiegs `index` (`eagerBytes`, `eagerPackages`, `eagerModules`, `eagerSource`).
 * `budget`: `eagerBytes` (eine Stufe, ein Vielfaches von 25.000), `tolerance` (Anteil darüber), `forbiddenPackages`,
 * `forbiddenModules` (eigene Module) und `startTexts` (die einzigen Textmodule des Einstiegs).
 */
export function entryBudgetProblems(report, budget) {
  if (!report) return ['Der Bericht über den Einstieg der Oberfläche fehlt (npm run build).']
  const problems = []
  const limit = limitOf(budget.eagerBytes, budget.tolerance)
  const step = stepFor(report.eagerBytes, budget.tolerance)
  if (budget.eagerBytes <= 0 || budget.eagerBytes % BUDGET_STEP !== 0) {
    problems.push(
      `scripts/quality/entry-budget.json: eagerBytes ist ${budget.eagerBytes}, erlaubt sind nur Vielfache von ` +
        `${BUDGET_STEP}. Für die gemessenen ${report.eagerBytes} Bytes reicht ${step}.`
    )
  }
  if (report.eagerBytes > limit) {
    problems.push(
      `${report.entry}: ${report.eagerBytes} Bytes laden vor dem ersten Bild, erlaubt sind ${limit} ` +
        `(${budget.eagerBytes} plus ${budget.tolerance * 100} %). Vor dem Verkleinern sind das ` +
        `${report.eagerSource.texts} Bytes Texte und ${report.eagerSource.code} Bytes Code. Größere Teile per import() nachladen ` +
        `oder, wenn der Zuwachs gewollt ist, in scripts/quality/entry-budget.json eagerBytes auf ${step} setzen.`
    )
  }
  const eager = new Set(report.eagerPackages)
  for (const name of budget.forbiddenPackages) {
    if (eager.has(name)) problems.push(`${report.entry}: ${name} lädt vor dem ersten Bild; es gehört hinter import().`)
  }
  return [...problems, ...moduleProblems(report, budget)]
}

/**
 * Module, die den Katalog in den Einstieg ziehen (performance/12): die vollen Zugänge und jeder Text, der nicht zur
 * Startseite gehört. Der Bündler legt auch Module ab, deren Import niemand benutzt; darum zählt der Build.
 */
function moduleProblems({ entry, eagerModules }, { forbiddenModules, startTexts }) {
  const forbidden = new Set(forbiddenModules)
  const allowed = new Set(startTexts)
  return eagerModules.flatMap((path) => {
    if (forbidden.has(path))
      return [
        `${entry}: ${path} lädt vor dem ersten Bild und zieht alle Texte mit. Code des Einstiegs nimmt ` +
          'src/renderer/src/composables/use-start-i18n.ts und src/shared/i18n/language.ts.'
      ]
    const text = /^src\/shared\/i18n\/(?:de|en)\/(.+)$/.exec(path)?.[1]
    if (text === undefined || allowed.has(text)) return []
    return [
      `${entry}: ${path} lädt vor dem ersten Bild. Den Import hinter import() legen oder, wenn die Startseite den ` +
        `Text zeigt, ${text} unter startTexts in scripts/quality/entry-budget.json eintragen.`
    ]
  })
}
