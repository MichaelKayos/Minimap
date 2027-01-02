import { expect, it, vi } from 'vitest'
import { createPluginCommands } from '@src/main/ipc/plugins/plugin-service'
import { createSettings } from '@src/main/settings'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'

function commands() {
  const settings = createSettings({
    store: jsonSettings(fakeAppData()),
    broadcast: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  const mayDisable = vi.fn(async (_id: string) => true)
  const selected = vi.fn((): string | undefined => 'probe.a')
  const failed = vi.fn(() => false)
  const service = createPluginCommands({ settings, mayDisable, selected, failed })
  return { ...service, settings, mayDisable, selected, failed }
}

it('schützt feste und unbekannte Erweiterungen, auch bei einer direkten Anfrage', async () => {
  const { switchPlugin, selected, mayDisable } = commands()
  selected.mockReturnValue(undefined)
  for (const id of ['git', 'unbekannt']) expect(await switchPlugin({ id, action: 'disable' }, fakePage(1))).toBe(false)
  expect(mayDisable).not.toHaveBeenCalled()
})

it('Abbruch, Wechsel der Instanz und ein zweites Fenster während der Rückfrage ändern nichts', async () => {
  const { switchPlugin, settings, selected, mayDisable } = commands()
  const off = { id: 'probe', action: 'disable' } as const
  mayDisable.mockResolvedValueOnce(false)
  expect(await switchPlugin(off, fakePage(1))).toBe(false)
  const first = switchPlugin(off, fakePage(1))
  selected.mockReturnValue('probe.b')
  expect(await switchPlugin(off, fakePage(2))).toBe(false)
  expect(await first).toBe(false)
  expect(settings.get('pluginSwitches')).toEqual({})
})

it('erhält andere Änderungen während der Rückfrage und prüft beim Wiederholen erneut', async () => {
  const { switchPlugin, settings, failed, mayDisable } = commands()
  const sender = fakePage(1)
  const off = switchPlugin({ id: 'inbox', action: 'disable' }, sender)
  settings.set('pluginSwitches', { canvas: 'off' })
  expect(await off).toBe(true)
  expect(settings.get('pluginSwitches')).toEqual({ canvas: 'off', inbox: 'off' })
  expect(await switchPlugin({ id: 'inbox', action: 'enable' }, sender)).toBe(true)
  failed.mockReturnValue(true)
  expect(await switchPlugin({ id: 'inbox', action: 'retry' }, sender)).toBe(true)
  expect(mayDisable).toHaveBeenCalledTimes(2)
  expect(settings.get('pluginSwitches')).toEqual({ canvas: 'off', inbox: 'on' })
})
