// Budget für den Einstieg der Oberfläche (technik/142): Was vor dem ersten Bild geladen wird,
// soll nicht unbemerkt wachsen. Die Zahlen liefert `fallow list --entry-weight --format json`
// (Quellbytes, nicht die Größe des Pakets).

/**
 * Die Verstöße des Einstiegs gegen das Budget; leer: eingehalten.
 * `report`: die Ausgabe von `fallow list --entry-weight --format json` für den Einstieg.
 * `budget`: `eagerBytes` (Stand beim Festlegen), `tolerance` (Anteil darüber), `forbiddenPackages`.
 */
export function entryBudgetProblems(report, budget) {
  const entry = report?.entry_weight?.entries?.find((candidate) => candidate.path === budget.entry)
  if (!entry) return [`Einstieg ${budget.entry} fehlt im Bericht von fallow.`]
  const problems = []
  const limit = Math.floor(budget.eagerBytes * (1 + budget.tolerance))
  if (entry.eager_bytes > limit) {
    problems.push(
      `${budget.entry}: ${entry.eager_bytes} Bytes laden vor dem ersten Bild, erlaubt sind ${limit} ` +
        `(${budget.eagerBytes} plus ${budget.tolerance * 100} %). Größere Teile per import() nachladen ` +
        'oder, wenn der Zuwachs gewollt ist, scripts/quality/entry-budget.json anheben.'
    )
  }
  const eager = new Set(entry.eager_packages.map((pack) => pack.name))
  for (const name of budget.forbiddenPackages) {
    if (eager.has(name)) problems.push(`${budget.entry}: ${name} lädt vor dem ersten Bild; es gehört hinter import().`)
  }
  return problems
}
