/**
 * Haupt-Teile im Test über den Schalter der Liste starten, wie die App (`switchMainPlugins`, erweiterungen/07 und 34):
 * keine abgeschaltet (`pluginSwitches: {}`, erweiterungen/37). Liefert je laufender Erweiterung einen Eintrag in der Folge der Liste;
 * laufend ist, was `switchedOrder` mit den Abgeschalteten (`switchedOff`, Vorgabe aus den Daten) und den
 * Fehlschlägen des Schalters als `ready` meldet, dieselbe reine Funktion,
 * mit der der Schalter rechnet. `dispose()` eines Eintrags schaltet die Erweiterung ab: `'off'` in `pluginSwitches`.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { vi } from 'vitest'
import { switchedOff, switchedOrder, type PluginSwitches } from '../../src/shared/plugins/order'
import type { AnyMainPlugin, PartsOf, StartOptions } from '../../src/main/ipc/plugins/define'
import { switchMainPlugins } from '../../src/main/ipc/plugins/switch'
import type { AppRouter } from '../../src/main/ipc/sender'
import type { Logger } from '../../src/main/ports/logger'
import { createSettings } from '../../src/main/settings'
import { fakeAppData } from '../fakes/app-data'

export function startSwitched<L extends readonly AnyMainPlugin[]>(
  list: L,
  router: AppRouter,
  parts: PartsOf<L>,
  log: Pick<Logger, 'error'>,
  options: StartOptions = {}
): ReadonlyMap<string, { dispose(): void }> {
  const settings = createSettings({
    store: jsonSettings(fakeAppData()),
    broadcast: vi.fn(),
    log: { info: vi.fn(), ...log }
  })
  settings.set('pluginSwitches', {})
  const switched = switchMainPlugins(list, router, parts, log, { ...options, settings })
  const plugins = list.map(({ plugin }) => plugin)
  const off = switchedOff(plugins, settings.get('pluginSwitches'))
  const { states } = switchedOrder(plugins, off, [...switched.failures().keys()])
  const switchOff = (id: string) => () =>
    settings.set('pluginSwitches', { ...settings.get('pluginSwitches'), [id]: 'off' })
  return new Map(
    plugins.flatMap(({ id }) => (states.get(id)?.state === 'ready' ? [[id, { dispose: switchOff(id) }] as const] : []))
  )
}

/** Der Schalter mit diesen Erweiterungen ausdrücklich aus (erweiterungen/37), für Tests. */
export const switchesOff = (ids: readonly string[]): PluginSwitches =>
  Object.fromEntries(ids.map((id) => [id, 'off'] as const))
