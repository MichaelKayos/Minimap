/**
 * Die Kennzeichen des Hauptprozesses außerhalb der Adapter (`Sha1OfBytes`,
 * `Sha256OfText` in `shared/text-shape`): Vorschau, Speichern und Einrichtung
 * rechnen hier, nicht je mit eigenem `createHash`. Die Datei-Adapter dürfen
 * `src/main` nicht importieren und rechnen in `adapters/node-files/write.ts`.
 */
import { createHash } from 'node:crypto'
import type { Sha1OfBytes, Sha256OfText } from '../shared/text-shape'

/** SHA-1 über Bytes, hex: das Kennzeichen, mit dem Vorschau und Editor einen Stand vergleichen. */
export const sha1OfBytes: Sha1OfBytes = (bytes) => createHash('sha1').update(bytes).digest('hex')

/** SHA-256 eines Textes in UTF-8, hex: das Kennzeichen in `setup.json`. */
export const sha256OfText: Sha256OfText = (text) => createHash('sha256').update(text, 'utf8').digest('hex')
