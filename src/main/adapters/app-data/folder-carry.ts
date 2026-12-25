/**
 * Die Einträge eines Ordners entfernen oder an seinen neuen Ort mitnehmen (ADR 0048): Schlüssel und Felder nennen
 * danach ihn.
 */
import { isRecord } from '../../../shared/util/as-object'
import { entriesIn, ownEntries, ownKeyPath, tupleOf, type Matcher, type Place } from './folder-match'

/** Der neue Ort eines Pfads und der neue Hash eines alten; `undefined`, wenn er nicht dazugehört. */
export interface Carrier {
  path(text: string): string | undefined
  hash(key: string): string | undefined
}

export interface Carrying {
  carrier: Carrier
  /** Ob der Eintrag mitzieht; sonst fällt er weg. */
  isWorth(entry: unknown, key: string): boolean
  /** Am neuen Ort steht schon etwas: Der Eintrag bleibt unter dem alten. */
  blocked(): void
}

function movedKey(key: string, carrier: Carrier): string {
  const hashed = carrier.hash(key)
  if (hashed !== undefined) return hashed
  const { prefix, path } = ownKeyPath(key)
  const moved = carrier.path(path)
  if (moved !== undefined) return prefix + moved
  const parts = tupleOf(key)
  if (parts.length === 0) return key
  return JSON.stringify(parts.map((part) => (typeof part === 'string' ? (carrier.path(part) ?? part) : part)))
}

/** Ersetzt nur Pfade in diesen Feldern, mit `deep` in jeder Tiefe. Geschriebener Text bleibt, wie er ist. */
function movedFields(entry: unknown, fields: readonly string[], carrier: Carrier, deep: boolean): unknown {
  if (Array.isArray(entry)) return deep ? entry.map((item) => movedFields(item, fields, carrier, deep)) : entry
  if (!isRecord(entry)) return entry
  return Object.fromEntries(
    Object.entries(entry).map(([name, value]) => {
      if (typeof value === 'string') return [name, fields.includes(name) ? (carrier.path(value) ?? value) : value]
      return [name, deep ? movedFields(value, fields, carrier, deep) : value]
    })
  )
}

function movedEntry(entry: unknown, { owner = [], nested }: Place, carrier: Carrier): unknown {
  const own = movedFields(entry, owner, carrier, false)
  return nested ? movedFields(own, nested, carrier, true) : own
}

/** Der Behälter ohne die Einträge der Ordner, mit `carrying` samt denen, die umziehen; derselbe, wenn keiner dabei war. */
export function rewritten(container: unknown, place: Place, matcher: Matcher, carrying?: Carrying): unknown {
  const all = entriesIn(container) ?? []
  const own = new Set(ownEntries(container, place, matcher)?.map(([key]) => key))
  if (own.size === 0) return container
  const isList = Array.isArray(container)
  const isSame = (other: unknown, moved: unknown): boolean =>
    isRecord(other) && isRecord(moved) && (place.owner ?? []).every((field) => other[field] === moved[field])

  function moved(key: string, entry: unknown, { carrier, blocked }: Carrying): [string, unknown] {
    const nextKey = isList ? key : movedKey(key, carrier)
    const next = movedEntry(entry, place, carrier)
    const isTaken = isList
      ? all.some(([other, value]) => !own.has(other) && isSame(value, next))
      : nextKey !== key && all.some(([other]) => other === nextKey)
    if (!isTaken) return [nextKey, next]
    blocked()
    return [key, entry]
  }

  const entries = all.flatMap(([key, entry]): [string, unknown][] => {
    if (!own.has(key)) return [[key, entry]]
    if (carrying?.isWorth(entry, key)) return [moved(key, entry, carrying)]
    return place.empties ? [[key, null]] : []
  })
  return isList ? entries.map(([, entry]) => entry) : Object.fromEntries(entries)
}
