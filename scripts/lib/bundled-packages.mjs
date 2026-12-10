// Die Pakete, die Vite in out/renderer bündelt und die in devDependencies stehen (electron-builder soll sie
// nicht doppelt einpacken). Es gibt eine Liste: `toolingDependencies` in .fallowrc.jsonc, wo fallow sie
// braucht, um sie nicht als „devDependency in Produktion“ zu melden. `scripts/package/licenses.mjs` liest
// sie dort für die Lizenzdatei, und `scripts/quality/entry-budget.mjs` prüft sie nach dem Build gegen das,
// was der Build wirklich bündelt (codebase-quality/74).

/** `toolingDependencies` aus dem Text von .fallowrc.jsonc. */
export function toolingDependencies(fallowrcText) {
  // Nur ganze Kommentarzeilen entfernen; die Datei enthält sonst kein "//" außerhalb von Kommentaren.
  const config = JSON.parse(fallowrcText.replace(/^\s*\/\/.*$/gm, ''))
  return config.framework.flatMap((plugin) => plugin.toolingDependencies ?? [])
}

/**
 * Die Pakete aus devDependencies, die der Build bündelt, aber `listed` nicht nennt; leer: vollständig.
 * `reports`: die Berichte aller Einstiege des Builds (`bundledPackages`).
 */
export function unlistedBundledPackages(reports, devDependencies, listed) {
  const bundled = new Set(reports.flatMap((report) => report.bundledPackages))
  return [...bundled].filter((name) => name in devDependencies && !listed.includes(name)).sort()
}
