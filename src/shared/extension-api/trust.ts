/**
 * Die Vertrauensfrage je Ordner (erweiterungen/11, Q7, Architektur §7): Erweiterungen aus `.minimap/extensions/`
 * starten erst, wenn dem Ordner vertraut wird. Das Vertrauen gilt je Umgebung und ist an den Hash über den Inhalt jeder
 * Erweiterung gebunden (jede Datei ihres Ordners, also Manifest und Bündel). Ändert sich der Inhalt, fragt Minimap
 * erneut, je Erweiterung mit „neu“ oder „geändert“.
 *
 * Gespeichert in `userData/extension-trust.json`: je Umgebung (ihr Pfad) die vertrauten Hashes je `id`. Gelesen mit
 * Valibot; was nicht passt, fällt weg und gilt als nicht vertraut. Ohne Node: Den Hash rechnet der Lader.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import type { LoadState } from './discover'

/** Die vertrauten Hashes eines Ordners, je `id` der Erweiterung. */
export type TrustedHashes = Readonly<Record<string, string>>

/** SHA-256 als Hex. */
export const HASH = /^[0-9a-f]{64}$/

const id = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]*$/))
const hash = v.pipe(v.string(), v.regex(HASH))

/** Die vertrauten Hashes der Umgebung `environment`; `undefined`, wenn ihr (noch) nicht vertraut wurde. */
export function trustedIn(stored: unknown, environment: string): TrustedHashes | undefined {
  const own = isRecord(stored) ? stored[environment] : undefined
  if (!isRecord(own)) return undefined
  return Object.fromEntries(
    Object.entries(own).filter(([key, value]) => v.is(id, key) && v.is(hash, value)) as [string, string][]
  )
}

/** Ob eine Erweiterung mit diesem Hash starten darf, sonst warum gefragt wird. */
export function trustState(extension: string, current: string, trusted: TrustedHashes | undefined): LoadState {
  if (!trusted) return { kind: 'untrusted' }
  const known = trusted[extension]
  if (known === current) return { kind: 'ready' }
  return { kind: 'untrusted', change: known === undefined ? 'new' : 'changed' }
}

/** Nach „Vertrauen und starten“: die bestätigten Hashes zu den bisherigen, nur für Erweiterungen, die es noch gibt. */
export function trustedAfter(
  current: TrustedHashes | undefined,
  confirmed: TrustedHashes,
  present: readonly string[]
): Record<string, string> {
  const merged = { ...current, ...confirmed }
  return Object.fromEntries(present.flatMap((one) => (merged[one] === undefined ? [] : [[one, merged[one]]])))
}

/** Woraus der Hash einer Erweiterung entsteht: je Datei ihr Pfad im Ordner und der Hash ihrer Bytes, nach Pfad. */
export const contentText = (files: readonly { readonly path: string; readonly digest: string }[]): string =>
  files
    .toSorted((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map(({ path, digest }) => `${JSON.stringify(path)} ${digest}\n`)
    .join('')
