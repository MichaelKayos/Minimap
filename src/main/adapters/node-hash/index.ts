/**
 * Die Kennzeichen (Hash) des Hauptprozesses: die einzige Stelle mit
 * `createHash`. Der Datei-Adapter rechnet damit seine `version`; Vorschau,
 * Speichern und Einrichtung bekommen sie über den Port der Dateien
 * (`EnvironmentFiles.hash`). Die Typen sind der Vertrag in `shared/text-shape`.
 */
import { createHash } from 'node:crypto'
import type { Sha1OfBytes, Sha256OfText } from '../../../shared/text-shape'

/** SHA-1 über Bytes, hex: das Kennzeichen, mit dem Vorschau und Editor einen Stand vergleichen. */
export const sha1OfBytes: Sha1OfBytes = (bytes) => createHash('sha1').update(bytes).digest('hex')

/** SHA-256 eines Textes in UTF-8, hex: das Kennzeichen eines gelesenen Stands und in `setup.json`. */
export const sha256OfText: Sha256OfText = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

/** SHA-256 von Bytes, hex. */
export const sha256OfBytes = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex')
