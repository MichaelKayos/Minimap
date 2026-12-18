/**
 * Die Startfolge der Erweiterungen aus ihren Abhängigkeiten (erweiterungen/05, Q22): Wer eine andere nutzt
 * (`uses`), startet nach ihr. Fehlt eine, steht die Erweiterung als „braucht X“ und startet nicht, ebenso wer sie
 * nutzt; die Glieder eines Kreises starten nicht und nennen ihn. Ein Zustand statt einer Ausnahme: Die Liste der
 * Erweiterungen zeigt ihn als Wort (Clickdummy 06), der Rest der App startet.
 *
 * Für Kern-Erweiterungen scheitert ein Kreis schon beim Übersetzen: Ihre Haupt-Teile nennen in `uses` den Teil,
 * den sie nutzen, und zwei Teile, die sich gegenseitig nennen, haben keinen Typ (TS7022).
 */
import type { Plugin } from './define'

export type PluginState =
  | { readonly state: 'ready' }
  /** Abgeschaltet über die Liste der Erweiterungen (erweiterungen/07, Q11). */
  | { readonly state: 'off' }
  /** Diese Erweiterungen fehlen oder starten selbst nicht. */
  | { readonly state: 'needs'; readonly missing: readonly string[] }
  /** Der Kreis ab dieser Erweiterung, bis sie wieder erscheint. */
  | { readonly state: 'cycle'; readonly cycle: readonly string[] }

interface StartOrder {
  /** Die startbaren Erweiterungen, jede nach denen, die sie nutzt; sonst in der Folge der Liste. */
  readonly start: readonly string[]
  readonly states: ReadonlyMap<string, PluginState>
}

type Node = Pick<Plugin, 'id' | 'uses'>

/** Der Kreis ab `id`, falls einer über ihre Abhängigkeiten zu ihr zurückführt. */
function cycleFrom(id: string, uses: ReadonlyMap<string, readonly string[]>): readonly string[] | undefined {
  const search = (path: readonly string[]): readonly string[] | undefined => {
    for (const next of uses.get(path.at(-1) ?? id) ?? []) {
      if (next === id) return [...path, id]
      if (!path.includes(next) && uses.has(next)) {
        const found = search([...path, next])
        if (found) return found
      }
    }
    return undefined
  }
  return search([id])
}

export function startOrder(list: readonly Node[]): StartOrder {
  const uses = new Map(list.map((plugin) => [plugin.id, plugin.uses ?? []] as const))
  const states = new Map<string, PluginState>()
  for (const { id } of list) {
    const cycle = cycleFrom(id, uses)
    if (cycle) states.set(id, { state: 'cycle', cycle })
  }
  const start: string[] = []
  const visit = (id: string): PluginState => {
    const known = states.get(id)
    if (known) return known
    const missing = (uses.get(id) ?? []).filter((used) => !uses.has(used) || visit(used).state !== 'ready')
    const state: PluginState = missing.length ? { state: 'needs', missing } : { state: 'ready' }
    states.set(id, state)
    if (state.state === 'ready') start.push(id)
    return state
  }
  for (const { id } of list) visit(id)
  return { start, states }
}

/**
 * Die Folge mit dem Schalter der Liste (erweiterungen/07, Q11): Eine abgeschaltete steht als „aus“ und startet
 * nicht; wer sie nutzt, steht als „braucht X“. Kennungen ohne Erweiterung in `disabled` zählen nicht.
 */
export function switchedOrder(list: readonly Node[], disabled: readonly string[]): StartOrder {
  const off = new Set(disabled)
  const order = startOrder(list.filter(({ id }) => !off.has(id)))
  const states = new Map<string, PluginState>(
    list.map(({ id }) => [id, off.has(id) ? { state: 'off' } : (order.states.get(id) ?? { state: 'off' })])
  )
  return { start: order.start, states }
}
