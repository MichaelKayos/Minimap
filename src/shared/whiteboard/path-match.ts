/**
 * Ob zwei Pfade eines Speicherbereichs dieselbe Datei meinen: Groß und klein zählt nicht, wie meist auf Windows und
 * macOS, und ein Umlaut nicht, ob er zusammengesetzt oder zerlegt geschrieben ist (macOS). Die eine Regel für Speicherort,
 * Suche, Vorlagen und vergebene Namen. Nur zum Vergleichen; geschrieben wird ein Pfad immer, wie er dasteht.
 */

/** Der Pfad oder Name als Schlüssel zum Vergleichen. */
export const foldedPath = (path: string): string => path.normalize('NFC').toLowerCase()

export const samePath = (one: string, other: string): boolean => foldedPath(one) === foldedPath(other)

/** Ob `path` unter `folder` liegt, gleich wie tief; der Ordner selbst nicht. */
export const isInFolder = (folder: string, path: string): boolean =>
  foldedPath(path).startsWith(`${foldedPath(folder)}/`)
