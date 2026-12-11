/** Dieselben Einträge in derselben Reihenfolge; ohne erste Liste (`undefined`) nie. */
export function sameList(a: readonly string[] | undefined, b: readonly string[]): boolean {
  return a !== undefined && a.length === b.length && a.every((entry, index) => entry === b[index])
}
