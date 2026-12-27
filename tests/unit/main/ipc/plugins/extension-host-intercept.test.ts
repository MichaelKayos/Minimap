/**
 * Eingreifer der Nutzer-Erweiterungen in der Aufsicht des Erweiterungs-Hosts (architecture/136): je laufender
 * Instanz und Ebene aus `intercepts` ihres Manifests einer, in der Folge des Hosts. Die Frage geht als
 * `extension-host.intercept` an den Host, die Antwort kommt mit `reply`; bleibt sie 5 s aus, endet der Host oder
 * kommt ein Fehler, ist das ein Ausfall dieses Eingreifers, nicht der App.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extensionHost as contract } from '@src/shared/contract/extension-host'
import { INTERCEPT_MS, type TaskStep } from '@src/shared/extension-api/intercept'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import { createExtensionHost } from '@src/main/ipc/plugins/extension-host'
import { createInterceptors } from '@src/main/workflows'
import { readManifest } from '@src/shared/extension-api/manifest'
import { fakeConnection } from '@tests/fakes/connection'
import { probeManifest } from '@tests/support/user-probe'

/** Ein Haupt-Teil mit gelesenem Manifest, wie die Aufsicht ihn bekommt (`readManifest`). */
const part = (key: string, intercepts: object): MainPart => {
  const read = readManifest(probeManifest(key, { intercepts }))
  if ('reason' in read) throw new Error(read.reason)
  return { key, id: key, manifest: read.manifest, code: `code ${key}` }
}

const step: TaskStep = {
  level: 'task',
  environment: '/a',
  workflow: 'w',
  version: '1',
  run: 'r',
  task: 't',
  kind: 'human',
  fields: {}
}

async function supervised(
  parts: MainPart[],
  read = async () => parts,
  disabled = () => [] as string[],
  allowed = () => true
) {
  const exits: Array<(code: number, stderr: string) => void> = []
  const host = createExtensionHost({
    start: () => ({ dispose: vi.fn(), onExit: (listener) => void exits.push(listener) }),
    parts: read,
    environmentOf: () => '/a',
    mayIntercept: (entry, root) => allowed() && (entry.key === entry.id || root === '/a'),
    disabled,
    safeMode: false,
    notify: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  await host.refresh()
  const connection = fakeConnection('extension-host:1', 'extension-host')
  host.opened(connection)
  const asked = () =>
    connection.send.mock.calls.filter(([channel]) => channel === contract.intercept.channel).map(([, value]) => value)
  return { host, asked, connection, exit: () => exits.at(-1)?.(1, '') }
}

async function approve(host: ReturnType<typeof createExtensionHost>) {
  const check = host.interceptors().find((item) => item.level === 'task')
  expect(await check?.handle(step)).toEqual({ failure: 'permission' })
  expect(check?.authorize?.(step.environment, step.run)).toBe(true)
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Eingreifer der Nutzer-Erweiterungen', () => {
  it('bindet eine Ordnerprüfung an ihr Projekt und verwirft die Antwort nach Widerruf', async () => {
    let grant = true
    const parts = [{ ...part('wache', { task: { reasons: [] } }), key: 'wache.f1' }]
    const { host, asked, connection } = await supervised(parts, undefined, undefined, () => grant)
    const list = createInterceptors(() => host.interceptors())
    expect(list.list('task', '/b')).toEqual([])
    expect(list.list('task')).toEqual([])
    const [guard] = list.list('task', '/a')
    expect(await guard?.handle({ ...step, environment: '/b' })).toEqual({ failure: 'crash' })
    expect(asked()).toHaveLength(0)
    await approve(host)
    const reply = guard?.handle(step)
    grant = false
    host.reply(0, { output: 'alt' }, connection)
    await expect(reply).resolves.toEqual({ failure: 'crash' })
    expect(await guard?.handle(step)).toEqual({ failure: 'crash' })
    grant = true
    expect(await guard?.handle(step)).toEqual({ failure: 'permission' })
    expect(asked()).toHaveLength(1)
    host.dispose()
  })

  it('hält beide Ebenen beim Neustart und nimmt nur Antworten der neuen Verbindung an', async () => {
    const parts = [part('wache', { run: { reasons: [] }, task: { reasons: [] } })]
    const read = vi.fn(async () => parts)
    const { host, connection, exit } = await supervised(parts, read)
    const list = createInterceptors(() => host.interceptors())
    await approve(host)
    const first = list.list('task')[0]?.handle(step)
    let resume!: () => void
    read.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resume = () => resolve(parts)
        })
    )
    exit()
    await expect(first).resolves.toEqual({ failure: 'crash' })
    expect(list.list('run')).toHaveLength(1)
    await expect(list.list('task')[0]?.handle(step)).resolves.toEqual({ failure: 'crash' })
    resume()
    await host.refresh()
    const next = fakeConnection('extension-host:2', 'extension-host')
    host.opened(next)
    await approve(host)
    const second = list.list('task')[0]?.handle(step)
    host.reply(0, { output: 'alt' }, connection)
    host.reply(1, { output: 'fremd' }, connection)
    host.reply(1, { output: 'neu' }, next)
    await expect(second).resolves.toEqual({ answer: 'neu' })
    host.dispose()
    expect(list.list('task')).toEqual([])
  })

  it('ein Ladefehler erhält die Pflicht, bewusstes Ausschalten hebt sie auf', async () => {
    const disabled: string[] = []
    const { host } = await supervised(
      [part('wache', { task: { reasons: [] } }), part('ohne', {})],
      undefined,
      () => disabled
    )
    host.failed('wache', 'load-failed')
    await host.refresh()
    await expect(host.interceptors()[0]?.handle(step)).resolves.toEqual({ failure: 'crash' })
    disabled.push('wache')
    await host.refresh()
    expect(host.interceptors()).toEqual([])
    host.dispose()
  })

  it('je Instanz und erklärter Ebene einer, nach den Kern-Erweiterungen', async () => {
    const { host } = await supervised([
      part('erste', { task: { reasons: ['a'] } }),
      part('ohne', {}),
      part('zweite', { run: { reasons: [] }, task: { reasons: ['b'] } })
    ])
    const interceptors = createInterceptors(() => host.interceptors())
    interceptors.add({ id: 'kern', level: 'task', reasons: [], handle: async () => ({ answer: { allow: true } }) }, 0)
    expect(interceptors.list('task').map(({ id, reasons }) => [id, reasons])).toEqual([
      ['kern', []],
      ['erste', ['a']],
      ['zweite', ['b']]
    ])
    expect(interceptors.list('run').map(({ id }) => id)).toEqual(['zweite'])
  })

  it('ein älteres Manifest hält den Lauf bis zur ausdrücklichen Freigabe an und erbt sie nicht', async () => {
    const { host, asked } = await supervised([part('wache', { task: { reasons: [] } })])
    const check = host.interceptors()[0]!
    expect(check.authorize?.('/a', 'r')).toBe(false)
    await approve(host)
    expect(await check.handle({ ...step, run: 'neu' })).toEqual({ failure: 'permission' })
    expect(await check.handle({ ...step, environment: '/b' })).toEqual({ failure: 'permission' })
    expect(asked()).toEqual([])
    host.dispose()
  })

  it('fragt den Host und gibt seine Antwort weiter', async () => {
    const { host, asked } = await supervised([part('wache', { task: { reasons: ['x'] } })])
    await approve(host)
    const reply = host.interceptors()[0]?.handle(step)
    expect(asked()).toEqual([{ call: 0, key: 'wache', level: 'task', step }])
    host.reply(0, { output: { reject: 'x' } })
    await expect(reply).resolves.toEqual({ answer: { reject: 'x' } })
  })

  it('keine Antwort in fünf Sekunden ist eine Zeitüberschreitung, ein Fehler im Host ein Absturz', async () => {
    const { host } = await supervised([part('wache', { task: { reasons: [] } })])
    const [entry] = host.interceptors()
    await approve(host)
    const late = entry?.handle(step)
    await vi.advanceTimersByTimeAsync(INTERCEPT_MS)
    await expect(late).resolves.toEqual({ failure: 'timeout' })
    const failed = entry?.handle(step)
    host.reply(1, { reason: 'failed' })
    await expect(failed).resolves.toEqual({ failure: 'crash' })
  })

  it('entzieht der Instanz offene Antworten und weitere Aufrufe schon vor dem Abgleich', async () => {
    const disabled: string[] = []
    const { host, asked } = await supervised([part('wache', { task: { reasons: [] } })], undefined, () => disabled)
    const entry = host.interceptors()[0]
    await approve(host)
    const pending = entry?.handle(step)
    disabled.push('wache')
    host.reply(0, { output: { allow: true } })
    await expect(pending).resolves.toEqual({ failure: 'crash' })
    await expect(entry?.handle(step)).resolves.toEqual({ failure: 'crash' })
    expect(asked()).toHaveLength(1)
    host.dispose()
  })

  it('endet der Host während der Frage, ist das ein Absturz dieses Eingreifers', async () => {
    const { host, exit } = await supervised([part('wache', { task: { reasons: [] } })])
    await approve(host)
    const reply = host.interceptors()[0]?.handle(step)
    exit()
    await expect(reply).resolves.toEqual({ failure: 'crash' })
  })
})
