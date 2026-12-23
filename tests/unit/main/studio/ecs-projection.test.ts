import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createEcsRegistry } from '@src/shared/studio/ecs-registry'
import { createEcsProjection, type ProjectionSource } from '@src/main/studio/ecs-projection'

const environment = absolutePath('/projekt')
const ticket = { environment, type: 'ticket', id: 'bereich/01' }
const step = { ...ticket, type: 'step' }
const secret = { ...step, id: 'privat' }
const version = { major: 1, minor: 0 }
const registry = createEcsRegistry()
registry.register(
  'core',
  ['ticket', 'studio'].map((name) => ({
    owner: 'core',
    name,
    kind: 'component',
    version,
    schema: [{ name: 'title', type: 'string' }],
    inputs: [],
    outputs: [],
    capabilities: []
  }))
)

function row(object: typeof ticket, component = 'core:ticket', links: (typeof ticket)[] = []) {
  return {
    object,
    revision: 1,
    raw: JSON.stringify({ id: component, version, payload: { title: object.id, extra: 'intern' } }),
    targets: links.map((target) => ({ kind: 'current' as const, object: target }))
  }
}
function source(component: string, rows: ReturnType<typeof row>[]) {
  const state = { revision: 1, rows, allowed: true }
  const listeners = new Set<Parameters<ProjectionSource['subscribe']>[1]>()
  const adapter: ProjectionSource = {
    component,
    canRead: () => state.allowed,
    read: vi.fn(async () => ({ revision: state.revision, rows: [...state.rows] })),
    subscribe(env, listener) {
      expect(env).toBe(environment)
      listeners.add(listener)
      return {
        dispose() {
          listeners.delete(listener)
        }
      }
    }
  }
  return {
    adapter,
    state,
    listeners,
    notify(revision: number, upsert: typeof rows = [], remove: (typeof ticket)[] = []) {
      for (const listener of listeners) listener({ revision, upsert, remove })
    }
  }
}

it('holt Änderungen während des ersten Lesens nach und gleicht Lücken je Quelle mit dem Neuaufbau ab', async () => {
  const tickets = source('core:ticket', [row(ticket)])
  const studio = source('core:studio', [row(ticket, 'core:studio')])
  const open = () => createEcsProjection(environment, registry, [tickets.adapter, studio.adapter])
  const live = open()
  const start = live.query()
  tickets.state.rows.push(row(step))
  tickets.state.revision = 2
  tickets.notify(2, [row(step)])
  expect((await start).map((entry) => entry.object)).toEqual([step, ticket])
  expect((await live.query(['core:ticket', 'core:studio'])).map((entry) => entry.object)).toEqual([ticket])
  tickets.state.rows = [row(step)]
  tickets.state.revision = 3
  tickets.notify(3, [], [ticket])
  expect(await live.query(['core:ticket', 'core:studio'])).toEqual([])
  const reads = vi.mocked(tickets.adapter.read).mock.calls.length
  tickets.state.rows = [row(ticket)]
  tickets.state.revision = 5
  tickets.notify(5, [row(ticket)])
  tickets.notify(4, [row(step)])
  tickets.notify(5, [], [ticket])
  const result = await live.query()
  expect(tickets.adapter.read).toHaveBeenCalledTimes(reads + 1)
  expect(studio.adapter.read).toHaveBeenCalledTimes(1)
  const restart = open()
  expect(result).toEqual(await restart.query())
  live.dispose()
  restart.dispose()
  expect(tickets.listeners.size + studio.listeners.size).toBe(0)
})

it('löst nur sichtbare Kanten auf, auch bei Zyklen, gleichem Objekt und Entzug während des Lesens', async () => {
  const tickets = source('core:ticket', [row(ticket, undefined, [step]), row(step, undefined, [ticket, secret])])
  const studio = source('core:studio', [row(secret, 'core:studio'), row(ticket, 'core:studio', [secret])])
  const projection = createEcsProjection(environment, registry, [tickets.adapter, studio.adapter])
  expect(
    (await projection.query()).find((entry) => entry.object.id === step.id && entry.object.type === step.type)?.targets
  ).toEqual([
    { object: ticket, revision: 1 },
    { object: secret, revision: 1 }
  ])
  studio.state.revision = 4
  studio.notify(4)
  const pending = projection.query()
  studio.state.allowed = false
  const publicRows = await pending
  expect(publicRows).toEqual(
    [step, ticket].map((object, i) => ({
      object,
      revision: 1,
      components: [{ id: 'core:ticket', values: { title: object.id } }],
      targets: [{ object: i === 0 ? ticket : step, revision: 1 }]
    }))
  )
  expect(studio.listeners.size).toBe(0)
  expect(await projection.query(['core:studio'])).toEqual([])
  studio.state.allowed = true
  expect(await projection.query()).toHaveLength(3)
  projection.dispose()
})

it('liest gesperrte Quellen gar nicht und lässt verspätete Ergebnisse nach dem Schließen fallen', async () => {
  const tickets = source('core:ticket', [row(ticket)])
  const studio = source('core:studio', [row(secret, 'core:studio')])
  studio.state.allowed = false
  const projection = createEcsProjection(environment, registry, [tickets.adapter, studio.adapter])
  const pending = projection.query()
  const late = [...tickets.listeners]
  projection.dispose()
  for (const notify of late) notify({ revision: 2, upsert: [row(step)], remove: [] })
  expect(await pending).toEqual([])
  expect(await projection.query()).toEqual([])
  expect(studio.adapter.read).not.toHaveBeenCalled()
  expect(studio.listeners.size + tickets.listeners.size).toBe(0)
})

it('ignoriert fremde Umgebungen, unpassende Komponenten, unbekannte Felder und fehlende Fixierungen', async () => {
  const foreign = { ...ticket, environment: absolutePath('/fremd') }
  const item = { ...row(step), targets: [{ kind: 'pinned' as const, object: ticket, revision: 1 }] }
  const adapter: ProjectionSource = {
    ...source('core:ticket', []).adapter,
    async read() {
      return { revision: 0, rows: [{ ...row(ticket), revision: 2 }, item, row(foreign), row(secret, 'core:studio')] }
    }
  }
  const projection = createEcsProjection(environment, registry, [adapter])
  const result = await projection.query()
  expect(result.map((entry) => entry.object)).toEqual([step, ticket])
  expect(result[0]?.targets).toEqual([])
  expect(result[1]?.components).toEqual([{ id: 'core:ticket', values: { title: ticket.id } }])
  projection.dispose()
})

it('zeigt bei einer nicht gedeckten Lücke keinen alten Wert und gleicht beim nächsten Lesen ab', async () => {
  const tickets = source('core:ticket', [row(ticket)])
  const view = createEcsProjection(environment, registry, [tickets.adapter])
  expect(await view.query()).toHaveLength(1)
  tickets.notify(4)
  expect(await view.query()).toEqual([])
  tickets.state.revision = 4
  tickets.state.rows = [row(step)]
  expect((await view.query()).map((entry) => entry.object)).toEqual([step])
  view.dispose()
})

it('verwirft ungültige Aktualisierungen und ordnet nach Wiedereinfügen wie beim Neustart', async () => {
  const tickets = source('core:ticket', [row(ticket), row(step)])
  const studio = source('core:studio', [row(ticket, 'core:studio')])
  const view = createEcsProjection(environment, registry, [tickets.adapter, studio.adapter])
  await view.query()
  tickets.notify(2, [{ ...row(ticket), revision: 0 }])
  expect((await view.query(['core:ticket'])).map((entry) => entry.object)).toEqual([step])
  tickets.notify(3, [row(ticket)])
  tickets.state.revision = 3
  const fresh = createEcsProjection(environment, registry, [studio.adapter, tickets.adapter])
  expect(await view.query()).toEqual(await fresh.query())
  view.dispose()
  fresh.dispose()
})

it('lässt einen überholten Abgleich nach Rechteentzug und neuer Freigabe nicht zurückschreiben', async () => {
  const tickets = source('core:ticket', [row(ticket)])
  const view = createEcsProjection(environment, registry, [tickets.adapter])
  await view.query()
  let resolve!: (value: Awaited<ReturnType<ProjectionSource['read']>>) => void
  const delayed = new Promise<Awaited<ReturnType<ProjectionSource['read']>>>((done) => {
    resolve = done
  })
  vi.mocked(tickets.adapter.read).mockReturnValueOnce(delayed)
  tickets.notify(4)
  const pending = view.query()
  tickets.state.allowed = false
  expect(await view.query()).toEqual([])
  tickets.state.allowed = true
  tickets.state.revision = 5
  tickets.state.rows = [row(step)]
  const latest = await view.query()
  resolve({ revision: 4, rows: [row(secret)] })
  await pending
  expect(await view.query()).toEqual(latest)
  expect(latest.map((entry) => entry.object)).toEqual([step])
  view.dispose()
})

it.each([1, 2])('begrenzt das Nachlesen bei einer Meldung pro Lesen mit Revisionssprung %i', async (jump) => {
  const tickets = source('core:ticket', [row(ticket)])
  const studio = source('core:studio', [row(step, 'core:studio')])
  let reads = 0
  vi.mocked(tickets.adapter.read).mockImplementation(async () => {
    const revision = tickets.state.revision
    // Auch die fehlerhafte Leseschleife im Test sicher beenden.
    if (++reads <= 5) {
      tickets.state.revision += jump
      tickets.notify(tickets.state.revision, [row(secret)], [ticket])
    }
    return { revision, rows: [row(ticket)] }
  })
  const view = createEcsProjection(environment, registry, [tickets.adapter, studio.adapter])
  const result = await view.query()
  expect(reads).toBe(jump === 1 ? 1 : 2)
  expect(result.map((item) => item.object)).toEqual(jump === 1 ? [step, secret] : [step])
  view.dispose()
})

it('löst ein während der Anmeldung synchron widerrufenes Abo sofort und liest erst nach neuer Freigabe', async () => {
  const tickets = source('core:ticket', [row(ticket)])
  const subscribe = tickets.adapter.subscribe
  tickets.adapter.subscribe = (env, notify) => {
    const subscription = subscribe(env, notify)
    tickets.state.allowed = false
    tickets.notify(2)
    tickets.state.allowed = true
    return subscription
  }
  const view = createEcsProjection(environment, registry, [tickets.adapter])
  expect(await view.query()).toEqual([])
  expect(tickets.listeners.size).toBe(0)
  expect(tickets.adapter.read).not.toHaveBeenCalled()
  tickets.adapter.subscribe = subscribe
  expect(await view.query()).toHaveLength(1)
  view.dispose()
})

it('sortiert die während des Lesens vertauschten Änderungen und übernimmt jede Revision nur einmal', async () => {
  const tickets = source('core:ticket', [row(ticket)])
  const view = createEcsProjection(environment, registry, [tickets.adapter])
  const pending = view.query()
  tickets.notify(3, [row(secret)], [step])
  tickets.notify(2, [row(step)], [ticket])
  tickets.notify(3, [], [secret])
  expect((await pending).map((item) => item.object)).toEqual([secret])
  expect(tickets.adapter.read).toHaveBeenCalledTimes(1)
  view.dispose()
})
