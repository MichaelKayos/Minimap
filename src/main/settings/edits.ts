/**
 * Was eine Wahl an einer Einstellung ändert (app-rahmen/133): der Unterschied zu dem, was der Wählende sah, statt des
 * ganzen Werts. Auf den frisch gelesenen Stand angewandt, bleibt so alles stehen, was er nicht zu sehen bekam, etwa weil
 * die Datei gesperrt war. Werte mit Namen darin ändert sie je Name, die je Ordner je Ordner und Name; sonst zählt der
 * Wert als Ganzes. Rein.
 */
import { ACCESS_LEVELS } from '../../shared/agent-api/access'
import type { SettingKey } from '../../shared/settings'
import { asObject } from '../../shared/util/as-object'

/** Werte mit Namen darin; `folders`: je Ordner ein solcher; `lists`: je Feld eine Liste, ein Eintrag zählt wie ein Name. */
const TABLES: Partial<Record<SettingKey, 'names' | 'folders' | 'lists'>> = {
  pluginSwitches: 'names',
  credentialFiles: 'lists',
  markdownImageAccess: 'folders',
  agentApiAccess: 'folders'
}

/**
 * Was ein Wert erlaubt, vom Strengsten an; `undefined` steht für keinen Eintrag. Für Werte mit Rechten, die als Ganzes
 * zählen, gilt aus vor an.
 */
const ORDER: Partial<Record<SettingKey, readonly unknown[]>> = {
  pluginSwitches: ['off', undefined, 'on'],
  markdownImageAccess: ['block', undefined, 'allow'],
  agentApiAccess: ['off', undefined, ...ACCESS_LEVELS.filter((level) => level !== 'off')]
}

/** Die Folge zu einem Teil der Einstellung. Ein Muster mehr sperrt mehr, eine Ausnahme mehr öffnet (agenten-zugriff/73). */
function orderOf(key: SettingKey, { folder }: Partial<Leaf>): readonly unknown[] {
  if (TABLES[key] === 'lists') return folder === 'exceptions' ? [undefined, true] : [true, undefined]
  return ORDER[key] ?? [false, true]
}

/**
 * Ein Name mit seinem Wert, `undefined` für entfernt. Ohne `name` steht er für den Eintrag des Ordners selbst. Bei
 * `lists` ist `folder` das Feld, `name` ein Eintrag seiner Liste und `at` seine Stelle darin; ohne
 * steht er am Ende, auch hinter dem, was inzwischen jemand anders ergänzte.
 */
interface Leaf {
  readonly folder?: string
  readonly name?: string
  readonly value: unknown
  readonly at?: number
}
type Leaves = ReadonlyMap<string, Leaf>
export type Edits = { readonly whole: unknown } | { readonly leaves: Leaves }

/** Zwei Werte einer Einstellung sind gleich, wenn sie als JSON gleich sind (Listen, Objekte je Ordner). */
export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** `idOf` gibt einem Ordner seinen Schlüssel: Unter Windows heißt derselbe manchmal anders geschrieben. */
export function createEdits(idOf: (folder: string) => string) {
  const isEntry = ({ name }: Leaf): boolean => name === undefined
  const entryId = (folder: string): string => JSON.stringify([idOf(folder)])

  const namesIn = (value: unknown, folder?: string): [string, Leaf][] =>
    Object.entries(asObject(value)).map(([name, one]) => [
      JSON.stringify([folder === undefined ? null : idOf(folder), name]),
      { ...(folder !== undefined && { folder }), name, value: one }
    ])

  function leavesOf(key: SettingKey, value: unknown): Leaves {
    if (TABLES[key] === 'names') return new Map(namesIn(value))
    if (TABLES[key] === 'lists')
      return new Map(
        Object.entries(asObject(value) as Record<string, readonly string[]>).flatMap(([field, list]) =>
          list.map((name, at) => [
            JSON.stringify([field, name]),
            { folder: field, name, value: true, ...(at < list.length - 1 && { at }) }
          ])
        )
      )
    return new Map(
      Object.entries(asObject(value)).flatMap(([folder, names]): [string, Leaf][] => [
        [entryId(folder), { folder, value: true }],
        ...namesIn(names, folder)
      ])
    )
  }

  /** Was aus `before` `after` macht. */
  function between(key: SettingKey, before: unknown, after: unknown): Edits {
    if (!TABLES[key]) return { whole: after }
    const [old, next] = [leavesOf(key, before), leavesOf(key, after)]
    const gone = [...old].filter(([id]) => !next.has(id)).map(([id, leaf]) => [id, { ...leaf, value: undefined }] as const) // prettier-ignore
    const changed = [...next].filter(([id, { value }]) => !old.has(id) || !same(old.get(id)?.value, value))
    return { leaves: new Map([...gone, ...changed]) }
  }

  /** Erst `first`, dann `next`; was damit wieder so steht wie in `stored`, ist keine Änderung mehr. */
  function joined(key: SettingKey, first: Edits | undefined, next: Edits, stored?: { value: unknown }): Edits {
    if ('whole' in next) return next
    const all = [...(first && 'leaves' in first ? first.leaves : []), ...next.leaves]
    if (!stored) return { leaves: new Map(all) }
    const known = leavesOf(key, stored.value)
    return { leaves: new Map([...new Map(all)].filter(([id, { value }]) => !same(known.get(id)?.value, value))) }
  }

  /**
   * Was von einer offenen Änderung bleibt, wenn statt `known` jetzt `stored` gespeichert ist: Einen Wert, den inzwischen
   * jemand anders setzte, macht sie nur noch enger. `undefined`, wenn nichts bleibt. Nur für Werte mit Rechten.
   */
  function upheld(key: SettingKey, edits: Edits, known: unknown, stored: unknown): Edits | undefined {
    const holds = (value: unknown, before: unknown, now: unknown, leaf: Partial<Leaf> = {}) => {
      const order = orderOf(key, leaf)
      return same(before, now) || order.indexOf(value) <= order.indexOf(now)
    }
    if ('whole' in edits) return holds(edits.whole, known, stored) ? edits : undefined
    const [before, now] = [leavesOf(key, known), leavesOf(key, stored)]
    const left = [...edits.leaves].filter(
      ([id, leaf]) => isEntry(leaf) || holds(leaf.value, before.get(id)?.value, now.get(id)?.value, leaf)
    )
    if (left.length === edits.leaves.size) return edits
    return left.length > 0 ? { leaves: new Map(left) } : undefined
  }

  /** Der Wert aus seinen Teilen. */
  function valueOf(key: SettingKey, leaves: Leaves): unknown {
    const all = [...leaves.values()]
    const names = (inside: readonly Leaf[]) =>
      Object.fromEntries(inside.map(({ name, value }) => [String(name), value]))
    if (TABLES[key] === 'names') return names(all)
    const entries = all.filter(isEntry).map(({ folder }) => folder as string)
    const inside = (folder: string) => all.filter((one) => !isEntry(one) && idOf(one.folder as string) === idOf(folder))
    return Object.fromEntries(entries.map((folder) => [folder, names(inside(folder))]))
  }

  /**
   * Listen mit den Änderungen: Erst geht, was entfernt ist, dann kommt jeder neue Eintrag an die Stelle, an der ihn der
   * Wählende sah. So bleibt ein geänderter in seiner Zeile, und die Vorgabe steht wieder in ihrer Folge.
   */
  function patchedLists(stored: unknown, leaves: Leaves): unknown {
    const changes = [...leaves.values()]
    const added = changes
      .filter(({ value }) => value !== undefined)
      .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || 0)
    const listed = Object.entries(asObject(stored)).map(([field, names]) => {
      const isGone = (name: string) => changes.some((one) => one.folder === field && one.name === name)
      const list = (names as readonly string[]).filter((name) => !isGone(name))
      for (const { folder, name, at = list.length } of added) if (folder === field && name) list.splice(at, 0, name)
      return [field, list]
    })
    return Object.fromEntries(listed)
  }

  /**
   * `stored` mit den Änderungen. Ein geänderter Ordner hat danach einen eigenen Eintrag, auch einen leeren: Ohne ihn erbte
   * ein Worktree wieder. Darum verschwindet auch keiner.
   */
  function patched(key: SettingKey, stored: unknown, edits: Edits): unknown {
    if ('whole' in edits) return edits.whole
    if (TABLES[key] === 'lists') return patchedLists(stored, edits.leaves)
    const merged = new Map(leavesOf(key, stored))
    for (const [id, leaf] of edits.leaves) {
      const { folder, value } = leaf
      if (isEntry(leaf) && value === undefined) continue
      if (folder !== undefined && !merged.has(entryId(folder))) merged.set(entryId(folder), { folder, value: true })
      if (value === undefined) merged.delete(id)
      else merged.set(id, leaf)
    }
    return valueOf(key, merged)
  }

  return { between, joined, upheld, patched }
}
