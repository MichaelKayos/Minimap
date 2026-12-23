/**
 * Der Verteiler (architecture/137) mit dem zählenden Ersatz des Wächters: ein Wächter des Adapters je Wurzel, jeder
 * Verbraucher bekommt genau die Pfade seiner Regel, `rescan` und `error` bekommen alle.
 */
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createWatchHubs } from '@src/main/environment'
import type { WatchEvent, WatchRule } from '@src/main/ports/file-watcher'
import { fakeFileWatcher, type FakeFileWatcher } from '@tests/fakes/file-watcher'

// Aufgelöst wie in der App: unter Windows mit Laufwerk (`D:\env`), sonst `/env`.
const env = resolve('/', 'env')
const at = (...parts: string[]): string => join(env, ...parts)

/** Bis alle Mikroaufgaben (Auflösen der Pfade, `ready`) gelaufen sind. */
const settled = (): Promise<void> => new Promise((done) => setTimeout(done, 0))

interface Probe {
  events: WatchEvent[]
  close(): void
}

function setup(links: Record<string, string> = {}) {
  const watcher = fakeFileWatcher()
  const hubs = createWatchHubs({ watcher, realpath: async (path) => links[path] ?? path })
  const watch = (root: string, rule: WatchRule): Probe => {
    const events: WatchEvent[] = []
    const watching = hubs.watch(root, rule, (event) => events.push(event))
    return { events, close: () => watching.close() }
  }
  return { watcher, hubs, watch }
}

const open = (watcher: FakeFileWatcher) => watcher.watches.filter((watch) => !watch.closed)
const touchedOf = (probe: Probe): string[] =>
  probe.events.flatMap((event) => (event.kind === 'touched' ? [event.path] : []))

/** Die Verbraucher einer offenen Umgebung, mit ihren Regeln wie in der App. */
function environmentConsumers(watch: (root: string, rule: WatchRule) => Probe) {
  return {
    catalog: watch(env, { depth: 7, skip: ['.git', 'node_modules', '.claude', '.minimap'] }),
    explorer: watch(at('src'), { depth: 0 }),
    board: watch(at('.scratch'), { depth: 2 }),
    studio: watch(at('.scratch'), {
      depth: 3,
      keep: [
        { depth: 1, name: 'prototype' },
        { depth: 3, name: 'main.ts' }
      ]
    }),
    config: watch(at('.minimap', 'workflow.json'), { depth: 0 }),
    inbox: watch(env, {
      depth: 3,
      keep: [
        { depth: 0, name: '.minimap' },
        { depth: 1, name: 'chats' },
        { depth: 3, suffix: '.md' }
      ]
    }),
    canvas: watch(at('docs'), { depth: 0, keep: [{ depth: 0, suffix: '.canvas' }] }),
    reflog: watch(at('.git'), { depth: 1, keep: [{ depth: 0, name: 'logs' }] })
  }
}

describe('createWatchHubs', () => {
  it('eine Umgebung mit Explorer, Board, Studio, Canvas, Inbox und Reflog hat einen Wächter des Adapters', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    const consumers = environmentConsumers(watch)
    await settled()
    await settled()

    expect(open(watcher).map((one) => one.root)).toEqual([env])
    for (const probe of Object.values(consumers)) expect(probe.events).toEqual([{ kind: 'ready' }])
  })

  it('jeder Verbraucher bekommt genau die Pfade seiner Regel, mit seinem Pfad', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    const consumers = environmentConsumers(watch)
    await settled()
    await settled()
    for (const probe of Object.values(consumers)) probe.events.length = 0
    const os = open(watcher)[0]!

    for (const path of [
      at('src', 'a.ts'),
      at('src', 'deep', 'b.ts'),
      at('.scratch', 'f', 'issues', 'x.md'),
      at('.scratch', 'f', 'prototype', 'p', 'main.ts'),
      at('.minimap', 'workflow.json'),
      at('.minimap', 'chats', 't', 'n.md'),
      at('docs', 'plan.canvas'),
      at('docs', 'plan.md'),
      at('.git', 'logs', 'HEAD'),
      at('.git', 'index'),
      at('node_modules', 'x', 'y.js')
    ])
      os.emit({ kind: 'touched', path })

    expect(touchedOf(consumers.catalog)).toEqual([
      at('src', 'a.ts'),
      at('src', 'deep', 'b.ts'),
      at('.scratch', 'f', 'issues', 'x.md'),
      at('.scratch', 'f', 'prototype', 'p', 'main.ts'),
      at('docs', 'plan.canvas'),
      at('docs', 'plan.md')
    ])
    expect(touchedOf(consumers.explorer)).toEqual([at('src', 'a.ts')])
    expect(touchedOf(consumers.board)).toEqual([at('.scratch', 'f', 'issues', 'x.md')])
    expect(touchedOf(consumers.studio)).toEqual([at('.scratch', 'f', 'prototype', 'p', 'main.ts')])
    expect(consumers.config.events).toEqual([
      { kind: 'touched', path: at('.minimap', 'workflow.json') },
      { kind: 'rescan' }
    ])
    expect(touchedOf(consumers.inbox)).toEqual([at('.minimap', 'chats', 't', 'n.md')])
    expect(touchedOf(consumers.canvas)).toEqual([at('docs', 'plan.canvas')])
    expect(touchedOf(consumers.reflog)).toEqual([at('.git', 'logs', 'HEAD')])
  })

  it('die Regel des Wächters behält alles, was die Verbraucher brauchen, und nicht node_modules', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    environmentConsumers(watch)
    await settled()
    await settled()
    const { ruleKeeps } = await import('@src/main/ports/file-watcher')
    const rule = open(watcher)[0]!.rule

    expect(ruleKeeps(rule, ['src', 'deep', 'b.ts'])).toBe(true)
    expect(ruleKeeps(rule, ['.minimap', 'workflow.json'])).toBe(true)
    expect(ruleKeeps(rule, ['.git', 'logs', 'HEAD'])).toBe(true)
    expect(ruleKeeps(rule, ['.git', 'objects', 'ab'])).toBe(false)
    expect(ruleKeeps(rule, ['node_modules', 'x', 'y.js'])).toBe(false)
  })

  it('rescan und error erreichen alle Verbraucher, auch nach dem Neu-Anhängen', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    const consumers = Object.values(environmentConsumers(watch))
    await settled()
    await settled()
    const os = open(watcher)[0]!

    os.emit({ kind: 'error', message: 'kaputt' })
    os.rescan()

    for (const probe of consumers)
      expect(probe.events).toEqual([{ kind: 'ready' }, { kind: 'error', message: 'kaputt' }, { kind: 'rescan' }])
  })

  it('braucht ein neuer Verbraucher mehr, meldet der alte Wächter, bis der neue bereit ist; ready nur einmal', async () => {
    const watcher = fakeFileWatcher({ ready: false })
    const hubs = createWatchHubs({ watcher, realpath: async (path) => path })
    hubs.anchor(env)
    const explorer: WatchEvent[] = []
    hubs.watch(at('src'), { depth: 0 }, (event) => explorer.push(event))
    await settled()
    const first = open(watcher)[0]!
    first.emit({ kind: 'ready' })
    await settled()

    const config: WatchEvent[] = []
    hubs.watch(at('.minimap'), { depth: 0 }, (event) => config.push(event))
    await settled()
    const [old, next] = watcher.watches
    expect(next?.root).toBe(env)
    expect(old?.closed).toBe(false)
    old!.emit({ kind: 'touched', path: at('src', 'a.ts') })
    next!.emit({ kind: 'ready' })
    await settled()

    expect(old?.closed).toBe(true)
    expect(explorer).toEqual([{ kind: 'ready' }, { kind: 'touched', path: at('src', 'a.ts') }])
    expect(config).toEqual([{ kind: 'ready' }])
  })

  it('ein Verbraucher, den der Wächter schon deckt, hängt nichts neu an', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    watch(env, { depth: 7, skip: ['.git', 'node_modules'] })
    await settled()
    await settled()
    const later = watch(at('src', 'a', 'b'), { depth: 0 })
    await settled()

    expect(watcher.watches).toHaveLength(1)
    expect(later.events).toEqual([{ kind: 'ready' }])
  })

  it('mit dem letzten Verbraucher endet der Wächter', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    const a = watch(at('src'), { depth: 0 })
    const b = watch(at('docs'), { depth: 0 })
    await settled()
    await settled()

    a.close()
    expect(open(watcher)).toHaveLength(1)
    b.close()
    expect(open(watcher)).toEqual([])
  })

  it('außerhalb jeder Umgebung die eigene Wurzel; ein Wächter darüber übernimmt mit rescan', async () => {
    const { watcher, hubs, watch } = setup()
    const inner = watch(at('src'), { depth: 0 })
    await settled()
    await settled()
    expect(open(watcher).map((one) => one.root)).toEqual([at('src')])

    hubs.anchor(env)
    watch(env, { depth: 1 })
    await settled()
    await settled()

    expect(open(watcher).map((one) => one.root)).toEqual([env])
    expect(inner.events).toEqual([{ kind: 'ready' }, { kind: 'rescan' }])
  })

  it('touched an der eigenen Wurzel oder einem Ordner darüber meldet rescan', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    const probe = watch(at('a', 'b'), { depth: 0 })
    await settled()
    await settled()
    probe.events.length = 0
    const os = open(watcher)[0]!

    os.emit({ kind: 'touched', path: at('a') })
    os.emit({ kind: 'touched', path: at('a', 'b') })
    os.emit({ kind: 'touched', path: at('ab') })

    expect(probe.events).toEqual([{ kind: 'rescan' }, { kind: 'touched', path: at('a', 'b') }, { kind: 'rescan' }])
  })

  it('führt der Weg durch einen Verweis oder folgt er Verweisen, behält er die eigene Wurzel', async () => {
    const { watcher, hubs, watch } = setup({ [at('linked')]: resolve('/', 'elsewhere') })
    hubs.anchor(env)
    watch(env, { depth: 7 })
    watch(at('linked'), { depth: 0 })
    watch(at('src'), { depth: 1, followLinks: true })
    await settled()
    await settled()

    expect(
      open(watcher)
        .map((one) => one.root)
        .sort()
    ).toEqual([env, at('linked'), at('src')].sort())
    expect(watcher.watches.find((one) => one.root === at('src'))?.rule.followLinks).toBe(true)
  })

  it('nach close bekommt ein Verbraucher nichts mehr, auch wenn er noch nicht angehängt war', async () => {
    const { watcher, hubs, watch } = setup()
    hubs.anchor(env)
    const gone = watch(at('src'), { depth: 0 })
    gone.close()
    await settled()
    await settled()

    expect(watcher.watches).toEqual([])
    expect(gone.events).toEqual([])
  })
})

describe('Bilanz der Dateiwächter im Studio', () => {
  const environment = absolutePath(env)
  it('unterscheidet zehnmal zwei Verbraucher am selben Wächter, auch in umgekehrter Schließfolge', async () => {
    const { hubs, watcher } = setup()
    const active = () => hubs.inventory(environment).filter((row) => row.ended === undefined)
    for (let cycle = 0; cycle < 10; cycle++) {
      const deliveries: WatchEvent[] = []
      const consumers = ['studio', 'explorer'].map((owner) =>
        hubs.watch(env, { depth: 0 }, (event) => deliveries.push(event), { environment, owner })
      )
      await settled()
      expect(open(watcher)).toHaveLength(1)
      const rows = active()
      expect(rows.map((row) => row.owner)).toEqual(['studio', 'explorer'])
      expect(rows[0]?.hub).toBeDefined()
      expect(rows[0]?.hub).toBe(rows[1]?.hub)
      expect(rows[0]?.id).not.toBe(rows[1]?.id)
      const source = open(watcher)[0]!
      source.touch('a')
      if (cycle % 2) consumers.reverse()
      consumers[0]!.close()
      consumers[0]!.close()
      expect(active()).toHaveLength(1)
      source.rescan()
      consumers[1]!.close()
      source.touch('b')
      expect(deliveries.map(({ kind }) => kind)).toEqual(['ready', 'ready', 'touched', 'touched', 'rescan'])
      expect(active()).toEqual([])
      expect(open(watcher)).toEqual([])
      const last = hubs.inventory(environment).slice(-2)
      expect(last.map((row) => row.last?.kind).sort()).toEqual(['rescan', 'touched'])
      expect(last.every((row) => row.ended !== undefined && row.ended >= row.started)).toBe(true)
    }
  })

  it('zeigt nur ausdrücklich zugeordnete Quellen der Umgebung und keine Inhalte der Meldungen', async () => {
    const { hubs, watcher } = setup()
    const known = hubs.watch(env, { depth: 1 }, () => {}, { environment, owner: 'studio' })
    const unknown = hubs.watch(env, { depth: 1 }, () => {})
    const unassigned = hubs.watch(env, { depth: 1 }, () => {}, { environment, owner: undefined })
    await settled()
    open(watcher)[0]!.emit({ kind: 'error', message: 'privat' })
    expect(hubs.inventory(absolutePath(at('nested')))).toEqual([])
    expect(hubs.inventory()[0]).toMatchObject({ owner: 'unknown', last: { kind: 'error' } })
    expect(hubs.inventory()[0]).not.toHaveProperty('root')
    expect(hubs.inventory()[0]).not.toHaveProperty('rule')
    const rows = hubs.inventory(environment)
    expect(rows).toHaveLength(2)
    expect(rows[1]?.owner).toBe('unknown')
    expect(rows[1]).not.toHaveProperty('root')
    expect(rows[1]).not.toHaveProperty('rule')
    unassigned.close()
    expect(JSON.stringify(rows)).not.toContain('privat')
    rows[0]!.rule!.depth = 7
    expect(hubs.inventory(environment)[0]).toMatchObject({ root: env, rule: { depth: 1 } })
    known.close()
    unknown.close()
  })

  it('begrenzt beendete Registrierungen auch beim Schließen vor dem Anhängen', async () => {
    const { hubs, watcher } = setup()
    for (let i = 0; i < 257; i++) hubs.watch(env, { depth: 0 }, () => {}).close()
    await settled()
    expect(watcher.watches).toEqual([])
    expect(hubs.inventory()).toHaveLength(256)
    expect(hubs.inventory()[0]?.id).toBe(2)
  })
})
