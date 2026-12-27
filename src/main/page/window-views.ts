/**
 * Eine Ansicht je Fenster (workflows/90): Wer einmal gefragt hat, bekommt sie wieder, sobald sie für sein Fenster anders ist
 * als zuletzt.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { EventEntry, ValueOf } from '../../shared/contract/define'
import type { WindowConnection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import { publish } from './publish'

/** Der Ordner einer Arbeit, wie ein Fenster ihn nennt: sein Name und ob es der eigene ist. */
type NameFolder = (environment: AbsolutePath) => { folder: string; own: boolean }

/** `current` liest den Stand einmal; was es zurückgibt, macht daraus die Ansicht eines Fensters. */
export function createWindowViews<E extends EventEntry<unknown>>(
  registry: Pick<WindowRegistry, 'environmentPages'>,
  event: E,
  current: () => (named: NameFolder) => ValueOf<E>
) {
  const told = new WeakMap<WindowConnection, string>()
  function naming(own: AbsolutePath): NameFolder {
    const names = new Map(registry.environmentPages().map(({ environment }) => [environment.path, environment.name]))
    return (environment) => ({ folder: names.get(environment) ?? '', own: environment === own })
  }
  return {
    view(page: WindowConnection, own: AbsolutePath): ValueOf<E> {
      const view = current()(naming(own))
      told.set(page, JSON.stringify(view))
      return view
    },
    tell(): void {
      const asked = registry.environmentPages().filter(({ page }) => told.has(page))
      // Den Stand liest nur, wer ihn auch zeigt.
      if (!asked.length) return
      const viewOf = current()
      for (const { environment, page } of asked) {
        const last = told.get(page)
        const view = viewOf(naming(environment.path))
        const text = JSON.stringify(view)
        if (last === text) continue
        told.set(page, text)
        publish(page, event, view)
      }
    }
  }
}
