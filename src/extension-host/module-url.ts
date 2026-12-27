/**
 * Der Code eines Haupt-Teils als Modul-Adresse (erweiterungen/12): Der Kern schickt die geprüften Bytes, der Host lädt
 * genau sie, als `data:`-Adresse; zwischen Prüfen und Laden liest niemand die Datei neu. `@minimap/extension-api`
 * kommt vom Host (Q14): ein kleines Modul mit `defineExtension`. Module von Node (`node:fs`) lädt ein solches Modul
 * wie jedes andere; relative Importe nicht, ein Haupt-Teil ist ein Bündel in einer Datei.
 */

/** Die Laufzeit von `@minimap/extension-api` im Host, wie `packages/extension-api/index.js`. */
const RUNTIME = 'export const defineExtension = (extension) => extension;'

const dataUrl = (code: string): string => `data:text/javascript,${encodeURIComponent(code)}`

/** Ein Import von `@minimap/extension-api`: `from "…"`, `import "…"`, `import("…")`. */
const API_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])@minimap\/extension-api\2/g

export function moduleUrl(code: string): string {
  const runtime = dataUrl(RUNTIME)
  return dataUrl(code.replace(API_IMPORT, (_all, before: string) => `${before}"${runtime}"`))
}
