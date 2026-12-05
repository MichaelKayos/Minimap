import * as v from 'valibot'
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { event, message, none, request, type } from '../shared/contract/define'

const ipcRenderer = vi.hoisted(() => ({
  invoke: vi.fn(),
  send: vi.fn(),
  on: vi.fn(),
  removeListener: vi.fn()
}))
vi.mock('electron', () => ({ ipcRenderer }))

const { apiOf } = await import('./contract')

const area = {
  list: request('area.list', { in: none, out: type<string[]>() }),
  open: request('area.open', { in: v.string(), out: type<boolean>() }),
  start: request('area.start', { in: v.optional(v.number()), out: type<void>() }),
  write: message('area.write', { in: v.object({ id: v.string(), data: v.string() }) }),
  changed: event('area.changed', type<string[]>())
}

beforeEach(() => vi.clearAllMocks())

describe('apiOf', () => {
  it('schickt Anfragen und Nachrichten auf ihrem Kanal', async () => {
    ipcRenderer.invoke.mockResolvedValue(true)
    const api = apiOf(area)

    await expect(api.open('/projekt')).resolves.toBe(true)
    void api.list()
    api.write({ id: 'a', data: 'x' })

    expect(ipcRenderer.invoke).toHaveBeenCalledWith('area.open', '/projekt')
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('area.list')
    expect(ipcRenderer.send).toHaveBeenCalledWith('area.write', { id: 'a', data: 'x' })
  })

  it('meldet Ereignisse unter on…, ohne das Electron-Ereignis, und meldet ab', () => {
    const api = apiOf(area)
    const seen = vi.fn()

    const stop = api.onChanged(seen)
    const handler = ipcRenderer.on.mock.calls[0]?.[1] as (event: unknown, value: unknown) => void
    handler({ sender: 'geheim' }, ['eins'])
    stop()

    expect(ipcRenderer.on).toHaveBeenCalledWith('area.changed', handler)
    expect(seen).toHaveBeenCalledWith(['eins'])
    expect(ipcRenderer.removeListener).toHaveBeenCalledWith('area.changed', handler)
  })

  it('leitet die Typen aus dem Vertrag ab', () => {
    type Api = ReturnType<typeof apiOf<typeof area>>
    expectTypeOf<Api['list']>().toEqualTypeOf<() => Promise<string[]>>()
    expectTypeOf<Api['open']>().toEqualTypeOf<(input: string) => Promise<boolean>>()
    expectTypeOf<Api['start']>().toEqualTypeOf<(input?: number) => Promise<void>>()
    expectTypeOf<Api['write']>().toEqualTypeOf<(input: { id: string; data: string }) => void>()
    expectTypeOf<Api['onChanged']>().toEqualTypeOf<(listener: (value: string[]) => void) => () => void>()
  })
})
