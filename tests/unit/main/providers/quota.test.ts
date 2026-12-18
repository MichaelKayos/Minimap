import { it, expect, vi } from 'vitest'
import { createQuotaService } from '@src/main/providers/quota'
import { targets } from '@src/shared/provider-settings'

const claude = targets.background.instanceId
const codex = targets.chat.instanceId
const window = { used: 60, minutes: 300, resetsAt: null, reportedAt: 1000 }
it('startet vor dem ersten Chat, teilt laufende Abfragen und sperrt deaktivierte Anbieter', async () => {
  const read = vi.fn(async () => [window])
  const service = createQuotaService(
    [
      { id: claude, read },
      { id: codex, read }
    ],
    (id) => id !== claude,
    () => [claude, codex, codex],
    () => []
  )
  const start = service.start()
  expect(read).toHaveBeenCalledTimes(1)
  expect(await service.ids()).toEqual([codex])
  expect(await service.read(codex, true)).toEqual({ instanceId: codex, source: 'account', windows: [window] })
  await start
  await service.read(claude, true)
  await service.read(codex, false)
  expect(read).toHaveBeenCalledTimes(1)
  service.dispose()
})
it('hält die Modellgruppen der zusätzlich installierten CLI getrennt von Startzielen', async () => {
  const service = createQuotaService(
    [{ id: 'antigravity', installed: async () => true, read: async () => [window] }],
    () => true,
    () => [],
    () => []
  )
  const ids = await service.ids()
  expect(ids).toEqual(['antigravity'])
  expect((await service.read(ids[0]!, false)).windows).toEqual([window])
  service.dispose()
})
it('lässt andere Anbieter bei einer hängenden Abfrage antworten und bricht beim Beenden ab', async () => {
  const service = createQuotaService(
    [
      { id: codex, read: () => new Promise(() => {}) },
      {
        id: claude,
        read: async () => {
          throw new Error()
        }
      }
    ],
    () => true,
    () => [codex, claude],
    () => [window]
  )
  const pending = service.read(codex, false)
  expect((await service.read(claude, false)).source).toBe('chat')
  service.dispose()
  expect((await pending).source).toBe('unavailable')
})
it('aktualisiert auf Wunsch und verwirft zurückgesetzte Zeitfenster', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
  try {
    const read = vi.fn(async () => [{ ...window, resetsAt: 5000 }])
    const service = createQuotaService(
      [{ id: codex, read }],
      () => true,
      () => [codex],
      () => []
    )
    await service.start()
    clock.mockReturnValue(4000)
    await service.read(codex, true)
    expect(read).toHaveBeenCalledTimes(2)
    clock.mockReturnValue(5500)
    expect((await service.read(codex, false)).windows).toEqual([])
    service.dispose()
  } finally {
    clock.mockRestore()
  }
})
