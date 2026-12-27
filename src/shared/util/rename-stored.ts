import { isRecord } from './as-object'

/**
 * Benennt in gespeicherten Daten jeden Wert `from` unter dem Schlüssel `key` in `to` um, in jeder Tiefe; alles andere
 * bleibt, wie es ist. Für Namen, die sich geändert haben und gespeichert lesbar bleiben (cli-aufrufe/28, Q10).
 */
export function renameStored(value: unknown, key: string, from: string, to: string): unknown {
  if (Array.isArray(value)) return value.map((item) => renameStored(item, key, from, to))
  if (!isRecord(value)) return value
  return Object.fromEntries(
    Object.entries(value).map(([name, item]) => [
      name,
      name === key && item === from ? to : renameStored(item, key, from, to)
    ])
  )
}
