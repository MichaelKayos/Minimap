import { createHash } from 'node:crypto'

/**
 * SHA-256 eines Textes in UTF-8, hex: so, wie der Node-Adapter des Datei-Ports
 * heute seine `version` bildet. Für erwartete Werte in Tests; der Code fragt
 * den Port (technik/109).
 */
export const sha256OfText = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex')
