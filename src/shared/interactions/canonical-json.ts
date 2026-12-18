/**
 * JSON mit sortierten Schlüsseln: Zwei Werte, die sich nur in der Reihenfolge
 * der Schlüssel unterscheiden, ergeben denselben Text. Grundlage für den
 * Vergleich fachlicher Nutzdaten (requestKey, wiederholte Ereignis-ID), für
 * die Größengrenzen und für Fingerabdrücke (`jsonFingerprint`).
 */
import { isRecord } from '../util/as-object'
import { compareText } from '../util/compare'

export function canonicalJson(value: unknown): string {
  // `undefined` ergibt bei JSON.stringify kein Text; hier den leeren.
  const text: string | undefined = JSON.stringify(value, (_key, item: unknown) => {
    if (!isRecord(item)) return item
    const entries = Object.entries(item).sort(([a], [b]) => compareText(a, b))
    return Object.fromEntries(entries)
  })
  return text ?? ''
}

/** Sind beide Werte als JSON gleich, unabhängig von der Reihenfolge der Schlüssel? */
export const sameJson = (a: unknown, b: unknown): boolean => canonicalJson(a) === canonicalJson(b)

/** Die Länge des JSON-Texts; `undefined` ergibt 0. */
export const jsonLength = (value: unknown): number => canonicalJson(value).length

/** Ein 53-Bit-Hash eines Texts (cyrb53) mit Startwert. */
function hash53(text: string, seed: number): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** Ein Fingerabdruck des JSON-Texts (Länge und zwei Hashes), unabhängig von der Reihenfolge der Schlüssel. */
export function jsonFingerprint(value: unknown): string {
  const text = canonicalJson(value)
  return `${text.length.toString(36)}.${hash53(text, 1)}.${hash53(text, 2)}`
}
