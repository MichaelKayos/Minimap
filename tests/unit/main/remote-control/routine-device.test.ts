import { it, expect, vi } from 'vitest'
import { pairedDevice } from '../adapters/remote-control/paired-device'
import { shared, root } from './computer'

it('erreicht Routinen über das Gerätetor nur mit beiden Rechten', async () => {
  const order = vi.fn(async () => ({ rows: [] }))
  const { chat } = await shared({ sources: { routines: { order, onChanged: () => ({ dispose() {} }), dispose() {} } } })
  const project = (await chat.starts.projects()).find((item) => item.name === 'A')!.id
  const input = { project, action: { kind: 'list' } }
  const denied = await pairedDevice(chat, [], { start: true, control: false })
  expect((await denied.call('/routines', input)).status).toBe(403)
  expect(order).not.toHaveBeenCalled()
  const withoutStart = await pairedDevice(chat, [], { start: false, control: true })
  expect((await withoutStart.call('/routines', input)).status).toBe(403)
  expect(order).not.toHaveBeenCalled()
  const allowed = await pairedDevice(chat, [], { start: true, control: true })
  const reply = await allowed.call('/routines', input)
  expect(reply.status).toBe(200)
  expect(JSON.parse(reply.data)).toEqual({ rows: [] })
  expect(order).toHaveBeenCalledWith(root, input.action, expect.any(Function), allowed.id, undefined)
})

it('führt Speichern und Starten trotz erneut übertragener Aufträge nur einmal aus', async () => {
  const order = vi.fn(async () => ({ rows: [] }))
  const { chat } = await shared({ sources: { routines: { order, onChanged: () => ({ dispose() {} }), dispose() {} } } })
  const project = (await chat.starts.projects()).find((item) => item.name === 'A')!.id
  const cleanup: (() => unknown)[] = []
  const device = await pairedDevice(chat, cleanup, { start: true, control: true })
  try {
    const actions = [
      {
        kind: 'save',
        config: {
          name: 'Report',
          prompt: 'Summarise',
          input: '',
          agent: '',
          trigger: 'manual',
          time: '09:00',
          enabled: true
        }
      },
      { kind: 'run', id: crypto.randomUUID(), revision: 1 }
    ]
    for (const action of actions) {
      const request = crypto.randomUUID()
      const send = () => device.call('/routines', { project, request, action })
      expect((await send()).status).toBe(204)
      expect(order).toHaveBeenLastCalledWith(root, action, expect.any(Function), device.id, request)
      expect((await device.call('/outcome', { request })).status).toBe(204)
      expect((await send()).status).toBe(204)
    }
    expect(order).toHaveBeenCalledTimes(2)
  } finally {
    for (const close of cleanup.reverse()) await close()
  }
})

it('prüft während der Auftragsbearbeitung noch einmal die Rechte des richtigen Handys', async () => {
  let authorized: (() => boolean) | undefined
  const order = vi.fn(async (_root: string, _action: unknown, check: () => boolean) => {
    authorized = check
    return { rows: [] }
  })
  const { chat } = await shared({ sources: { routines: { order, onChanged: () => ({ dispose() {} }), dispose() {} } } })
  const project = (await chat.starts.projects()).find((item) => item.name === 'A')!.id
  const cleanup: (() => unknown)[] = []
  const device = await pairedDevice(chat, cleanup, { start: true, control: true })
  try {
    await device.call('/routines', { project, action: { kind: 'list' } })
    expect(authorized?.()).toBe(true)
    await device.grant({ control: false })
    expect(authorized?.()).toBe(false)
  } finally {
    for (const close of cleanup.reverse()) await close()
  }
})
