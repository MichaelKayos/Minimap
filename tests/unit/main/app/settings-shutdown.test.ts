import { expect, it, vi } from 'vitest'
import { createSettings } from '@src/main/settings'
import { memorySettings } from '@tests/fakes/settings-store'
import { createLifecycle } from '@src/main/app/lifecycle'
import type { SettingChange } from '@src/shared/settings'

it('wartet beim Beenden auf ausstehende Änderungen in ihrer ursprünglichen Reihenfolge', async () => {
  const log = { error: vi.fn(), info: vi.fn() }
  const life = createLifecycle(log)
  let finish = () => {}
  const first = new Promise<undefined>((resolve) => {
    finish = () => resolve(undefined)
  })
  const save = vi.fn((_change: SettingChange) => first)
  const settings = createSettings({ log, broadcast: vi.fn(), store: { ...memorySettings(), save } })
  life.own({ name: 'settings', shutdown: settings.shutdown })
  settings.set('autoSave', true)
  settings.set('autoSave', false)
  const done = life.quitSteps()[0]?.run()
  expect(save).toHaveBeenCalledOnce()
  finish()
  await done
  expect(save.mock.calls.map(([change]) => change.value)).toEqual([true, false])
})
