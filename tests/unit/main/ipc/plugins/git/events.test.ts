/**
 * Die Ereignisse `git.*` der Erweiterung Git (architecture/131): aus dem, was die Wächter je Arbeitskopie sehen,
 * gebündelt je Art und Arbeitskopie, nie beim ersten Blick.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COLLECT_MS, createGitEvents } from '@src/main/ipc/plugins/git/events'
import { publishPluginEvent } from '@src/main/ipc/plugins/plugin-events'
import { absolutePath } from '@src/shared/brands'
import type { CheckoutFacts } from '@src/shared/git/checkout-facts'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'

const ENV = absolutePath('/repo')
const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const C = 'c'.repeat(40)

const facts = (change: Partial<CheckoutFacts> = {}): CheckoutFacts => ({
  checkout: '',
  branch: 'main',
  head: A,
  status: 'clean',
  upstream: 'in-sync',
  ...change
})

function setUp() {
  const events = recordingEvents()
  const source = createGitEvents({ publish: (name, payload) => publishPluginEvent(events, 'git', name, payload) })
  return { events, source }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('git.* aus dem Wächter des Checkouts', () => {
  it('der erste Blick meldet nichts, erst die erste Änderung danach', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts({ status: 'changes' }))
    vi.advanceTimersByTime(COLLECT_MS * 4)
    expect(events.names()).toEqual([])
    watch.seen(facts({ status: 'clean', head: B }))
    vi.advanceTimersByTime(COLLECT_MS)
    expectEvent(events, 'git.head-moved', { environment: ENV, checkout: '', from: A, to: B, branch: 'main' })
    expectEvent(events, 'git.status-changed', { state: 'clean' })
    expect(events.names()).toEqual(['git.head-moved', 'git.status-changed'])
  })

  it('Branchwechsel meldet git.branch-changed, kein git.head-moved', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ branch: 'feature/x', head: B }))
    vi.advanceTimersByTime(COLLECT_MS)
    expectEvent(events, 'git.branch-changed', { from: 'main', to: 'feature/x' })
    expectNoEvent(events, 'git.head-moved')
  })

  it('losgelöster HEAD: Branch leer', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ branch: '' }))
    vi.advanceTimersByTime(COLLECT_MS)
    expectEvent(events, 'git.branch-changed', { from: 'main', to: '' })
  })

  it('Stand zum Upstream', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ upstream: 'behind' }))
    vi.advanceTimersByTime(COLLECT_MS)
    expectEvent(events, 'git.upstream-changed', { state: 'behind' })
    expect(events.names()).toEqual(['git.upstream-changed'])
  })

  it('mehrere Änderungen in 250 ms: ein Ereignis je Art, vom ersten zum letzten Stand', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ head: B, status: 'changes' }))
    vi.advanceTimersByTime(COLLECT_MS / 2)
    watch.seen(facts({ head: C, status: 'conflict' }))
    vi.advanceTimersByTime(COLLECT_MS / 2)
    expect(events.names()).toEqual(['git.head-moved', 'git.status-changed'])
    expectEvent(events, 'git.head-moved', { from: A, to: C })
    expectEvent(events, 'git.status-changed', { state: 'conflict' })
  })

  it('hin und zurück in 250 ms: nichts', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ status: 'changes' }))
    watch.seen(facts())
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
  })

  it('ein Blick ohne Ergebnis meldet nichts und behält den Stand', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(null)
    vi.advanceTimersByTime(COLLECT_MS)
    watch.seen(facts({ head: B }))
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual(['git.head-moved'])
  })

  it('ein Commit ohne Branch vorher (neues Repo) bewegt keinen Kopf', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts({ head: null, status: 'changes' }))
    watch.seen(facts({ head: A }))
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual(['git.status-changed'])
  })

  it('zwei Fenster derselben Umgebung: jedes Ereignis einmal', () => {
    const { events, source } = setUp()
    const first = source.open(ENV)
    const second = source.open(ENV)
    first.seen(facts())
    second.seen(facts())
    first.seen(facts({ head: B }))
    vi.advanceTimersByTime(COLLECT_MS)
    // Ein später Blick des zweiten Fensters mit dem alten Stand meldet nichts zurück.
    second.seen(facts())
    second.seen(facts({ head: B }))
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual(['git.head-moved'])
    // Schließt das erste, sieht das zweite weiter.
    first.close()
    second.seen(facts({ head: C }))
    vi.advanceTimersByTime(COLLECT_MS)
    expectEvent(events, 'git.head-moved', { from: B, to: C })
  })

  it('nach dem letzten Fenster und erneutem Öffnen: wieder erst die erste Änderung', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.close()
    const again = source.open(ENV)
    again.seen(facts({ head: B, branch: 'other' }))
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
  })

  it('was nach dem Schließen wartet, verfällt', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ head: B }))
    watch.close()
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
  })

  it('ein Name, den Git nicht als Branch annähme, meldet nichts', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ branch: 'kein name' }))
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
    expect(events.rejected).toEqual([])
  })
})

describe('git.* der verknüpften Worktrees', () => {
  const linked = (change: Partial<CheckoutFacts> = {}): CheckoutFacts => ({
    checkout: 'board-2',
    branch: 'minimap/board',
    head: A,
    ...change
  })

  it('Branch und Kopf je Worktree, ohne Zustand und Upstream', () => {
    const { events, source } = setUp()
    source.linked(ENV, [linked(), linked({ checkout: 'other', branch: 'x' })])
    source.linked(ENV, [linked({ head: B }), linked({ checkout: 'other', branch: 'y' })])
    vi.advanceTimersByTime(COLLECT_MS)
    expectEvent(events, 'git.head-moved', { checkout: 'board-2', from: A, to: B, branch: 'minimap/board' })
    expectEvent(events, 'git.branch-changed', { checkout: 'other', from: 'x', to: 'y' })
    expect(events.names()).toHaveLength(2)
  })

  it('ein neuer Worktree meldet beim ersten Blick nichts; ein entfernter wird vergessen', () => {
    const { events, source } = setUp()
    source.linked(ENV, [])
    source.linked(ENV, [linked()])
    vi.advanceTimersByTime(COLLECT_MS)
    source.linked(ENV, [])
    source.linked(ENV, [linked({ head: B })])
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
  })

  it('ohne Beobachter der Umgebung vergessen', () => {
    const { events, source } = setUp()
    source.linked(ENV, [linked()])
    source.linked(ENV, undefined)
    source.linked(ENV, [linked({ head: B })])
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
  })
})

describe('Abbau', () => {
  it('nach dispose kommt nichts mehr', () => {
    const { events, source } = setUp()
    const watch = source.open(ENV)
    watch.seen(facts())
    watch.seen(facts({ head: B }))
    source.dispose()
    vi.advanceTimersByTime(COLLECT_MS)
    expect(events.names()).toEqual([])
  })
})
