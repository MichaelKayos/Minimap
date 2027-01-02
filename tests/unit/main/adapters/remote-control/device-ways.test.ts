/** Die Wege des Handys am lokalen Server: Jeder erreicht seinen Dienst, für App und `minimap serve --remote` gleich (369). */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import table from '@fixtures/remote-control/ways.json'
import { findPath, imagePath, remoteItems } from '@src/shared/remote'
import type { RemoteChat } from '@src/main/ports/remote-control'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const id = crypto.randomUUID()
const request = crypto.randomUUID()
const tails: Record<string, string> = {
  [remoteItems.history]: id + '/5',
  [remoteItems.agent]: id + '/reviewer',
  [remoteItems.pageTicket]: id + '/shop/12',
  [remoteItems.pullTicket]: id + '/a.md',
  [remoteItems.linked]: id + '/ticket/a',
  [remoteItems.agentLinks]: id + '/agent%3Adesign',
  [remoteItems.image]: imagePath(id, request, 0).slice(remoteItems.image.length),
  [remoteItems.find]: findPath({ session: id }, 'a').slice(remoteItems.find.length)
}
/** Gültige Aufträge, damit nicht schon die Form sie abweist. */
const bodies: Record<string, object> = {
  'approve-session': { requestId: 'r', actionId: 'a', runId: 'l' },
  daily: {},
  events: { change: 'allow' },
  'allow-all': { on: true },
  withdraw: { message: crypto.randomUUID() },
  unlink: { link: { kind: 'ticket', id: 'a/1' } },
  rename: { name: 'Neu' },
  // Ohne den gezeigten Stand.
  favorite: { on: true, sequence: undefined },
  move: { beside: crypto.randomUUID(), side: 'before', sequence: undefined }
}

/** Ein Chat, der alles anbietet und jeden Aufruf mitschreibt. */
function recorded() {
  const calls: string[] = []
  const quiet = new Set(['available', 'current', 'onChange', 'follow'])
  const wrap = <T extends object>(part: T, path = ''): T =>
    new Proxy(part, {
      get(target, key, self) {
        // Der Zugang des Geräts ist noch kein Aufruf; was danach kommt, zählt weiter mit.
        if (key === 'withToken') return () => self
        const value: unknown = Reflect.get(target, key, self)
        const name = path + String(key)
        if (typeof value === 'function')
          return (...args: unknown[]) => {
            if (!quiet.has(String(key))) calls.push(name)
            return Reflect.apply(value, target, args)
          }
        return value && typeof value === 'object' ? wrap(value, name + '.') : value
      }
    })
  const none = fakeRemoteChat()
  const chat = wrap<RemoteChat>({
    ...none,
    inbox: { ...none.inbox, available: () => true },
    agents: { ...none.agents, available: () => true },
    pulls: { ...none.pulls, available: () => true }
  })
  return { chat, calls }
}

describe('Wege des Handys', () => {
  const cleanups: (() => unknown)[] = []
  const { chat, calls } = recorded()
  /** Ohne den Blick auf die offenen Projekte, den jedes Lesen tut (remote-control/398). */
  const asked = () => calls.filter((call) => call !== 'projects.list')
  let device: Awaited<ReturnType<typeof pairedDevice>>
  beforeAll(async () => {
    device = await pairedDevice(chat, cleanups, { control: true, start: true })
  })
  afterAll(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup()
  })

  /** Was die übrigen Aufträge verlangen, prüfen ihre eigenen Tests. */
  const plain = table.ways.filter(({ way, beside }) => beside && !/^POST \/(?!action)/.test(way))
  it.each(plain.map(({ way }) => way))('%s kommt beim Dienst an', async (way) => {
    const [method = '', path = '', decision] = way.split(' ')
    calls.splice(0)
    const order = decision && { id, sequence: 1, decision, ...bodies[decision] }
    const { status } = await device.call(
      path.endsWith('/') ? path + (tails[path] ?? id) : path,
      method === 'POST' && order ? order : undefined
    )
    expect(status, 'die Form der Anfrage').not.toBe(400)
    expect(path === '/switcher' ? calls : asked()).not.toEqual([])
  })

  it('lässt Lesen, gesendete Bilder, Schreiben und die eigene wartende Nachricht durch', async () => {
    calls.splice(0)
    expect((await device.call('/sessions')).status).toBe(200)
    await device.call('/chat/' + id)
    await device.call(imagePath(id, crypto.randomUUID(), 0))
    await device.call('/prompt', { id, prompt: 'Hallo', sequence: 1 })
    expect(asked()).toEqual(['list', 'read', 'image', 'send'])
    // Unbekannt, aber gefragt: Der Weg selbst besteht.
    expect((await device.call('/outcome', { request: 'kaputt' })).status).toBe(400)
  })

  it('hängt Nachricht und Ausgang an das Gerät, das sie schickte', async () => {
    const from: string[] = []
    const withToken = (token: string): RemoteChat => {
      const received = async () => {
        from.push(token)
        return { value: true as const }
      }
      return fakeRemoteChat({ send: received, act: received })
    }
    const first = await pairedDevice(fakeRemoteChat({ withToken }), cleanups, undefined)
    const other = await first.another()
    await first.call('/prompt', { id, prompt: 'Hallo', sequence: 1, request })
    expect(from).toEqual([first.token])
    expect((await first.call('/outcome', { request })).status).toBe(204)
    expect((await other('/outcome', { request })).status).toBe(404)
    await other('/action', { id, sequence: 1, decision: 'withdraw', message: request })
    expect(from).toHaveLength(2)
    expect(from[1]).not.toBe(first.token)
    await first.call('/action', { id, sequence: 1, decision: 'go-on' })
    expect(from[2]).toBe(first.token)
  })

  it('startet mit „Alles erlauben“ nur mit beiden Rechten', async () => {
    const start = vi.fn(async (_order: unknown, authorized: () => boolean) =>
      authorized() ? { reason: 'failed' as const } : { reason: 'changed' as const }
    )
    const own = fakeRemoteChat()
    const offer = {
      worktree: true,
      providers: [
        { id: 'fake', state: 'ready' as const, models: [], profiles: ['ask-first' as const, 'allow-all' as const] }
      ]
    }
    const parts = await pairedDevice(
      { ...own, starts: { ...own.starts, start: start as never, offer: async () => offer } },
      cleanups,
      { start: true }
    )
    const order = { request: crypto.randomUUID(), project: id, provider: 'fake', model: 'm', effort: null }
    const begin = async (profile: string) =>
      (await parts.call('/start', { ...order, request: crypto.randomUUID(), profile, folder: 'main', prompt: 'x' }))
        .data
    expect(await begin('allow-all')).toBe('{"reason":"changed"}')
    expect(await begin('ask-first')).toBe('{"reason":"failed"}')
    await parts.grant({ control: true })
    expect(await begin('allow-all')).toBe('{"reason":"failed"}')
    expect((await parts.call('/offer/' + id)).data).toContain('allow-all')
  })

  it('bietet „Alles erlauben“ und „Für diesen Chat erlauben“ an', async () => {
    const request = { kind: 'command' as const, subject: 'ls', requestId: 'r', actionId: 'a', runId: 'l' }
    const view = { status: 'needs-you', writable: true, allowsAll: false, sequence: 1 }
    const read = async () => ({ ...view, requests: [{ ...request, canApprove: true, forSession: true }] }) as never
    const parts = await pairedDevice({ ...fakeRemoteChat(), read }, cleanups, { control: true, start: true })
    const shown = JSON.parse((await parts.call('/chat/' + id)).data)
    expect(shown.requests[0]).toMatchObject({ ...request, canApprove: true })
    expect([shown.allowsAll, shown.requests[0].forSession]).toEqual([false, true])
  })
})
