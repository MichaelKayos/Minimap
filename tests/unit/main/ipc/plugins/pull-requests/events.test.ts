/**
 * `pull-requests.*` über den Schalter der Liste (workflows/71): Eine Aktivierung in der Ablage weckt das Lesen, der
 * Vergleich meldet in den Sink, „Synchronisieren“ geht denselben Weg.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { fakePage } from '@tests/fakes/connection'
import { expectEvent } from '@tests/fakes/event-sink'
import { labels, pull, pullsRead } from '@tests/fakes/watched-pulls'
import { root, settled, setUp } from './plugin-harness'

describe('Ereignisse der Pull Requests (workflows/71)', () => {
  it('liest ohne aktiven Autopiloten nicht, mit einem gleich, und hört mit ihm auf', async () => {
    const { contributions, watched, activate, activations, route } = setUp()
    contributions.environmentOpened(root)
    await settled()
    expect(watched).not.toHaveBeenCalled()
    const off = { value: { on: false, at: null } }
    expect(await route.call(pullRequests.watchState, undefined, fakePage(1))).toEqual(off)
    expect(activate()).toBe(true)
    await settled()
    expect(watched).toHaveBeenCalledTimes(1)
    expect(await route.call(pullRequests.watchState, undefined, fakePage(1))).toMatchObject({ value: { on: true } })
    activations.remove('review.bpmn')
    expect(await route.call(pullRequests.readNow, undefined, fakePage(1))).toEqual(off)
    expect(watched).toHaveBeenCalledTimes(1)
  })

  it('liest nach einer kürzeren Einstellung ohne Neustart früher (workflows/86)', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    try {
      const { contributions, watched, activate, settings } = setUp()
      contributions.environmentOpened(root)
      activate()
      await settled()
      await vi.advanceTimersByTimeAsync(2 * 60_000)
      expect(watched).toHaveBeenCalledTimes(1)
      settings.set('pullRequestsInterval', 3)
      await vi.advanceTimersByTimeAsync(59_000)
      expect(watched).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(2_000)
      await settled()
      expect(watched).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('räumt den eigenen alten Anspruch auf, solange ein Autopilot zuhört, sonst schreibt es nichts (workflows/85)', async () => {
    for (const leaves of [false, true]) {
      const { contributions, github, activate, activations } = setUp()
      github.claim(1, { machineId: 'id-1', machine: 'Büro' })
      github.close(1, 0)
      // Er geht aus, während das Aufräumen schon fragt, was weg kann.
      github.world.before = async ({ path }) => {
        if (leaves && path.startsWith('git/matching-refs/')) activations.remove('review.bpmn')
      }
      contributions.environmentOpened(root)
      activate()
      const calls = () => github.writes()
      if (leaves) await vi.waitFor(() => expect(github.calls.length).toBeGreaterThan(0))
      else await vi.waitFor(() => expect(calls()).toHaveLength(1))
      await settled()
      expect(calls()).toEqual(leaves ? [] : ['DELETE git/refs/minimap/claims/pr-1'])
    }
  })

  it('bietet dem Kern den gelesenen Stand für die Bedingungen eines Schritts (workflows/73)', async () => {
    const { contributions, activate } = setUp()
    contributions.environmentOpened(root)
    activate()
    await settled()
    const facts = contributions.pullRequestFacts()
    expect(facts?.latest(root)).toMatchObject({ pulls: [{ number: 1 }] })
    expect(await facts?.read(absolutePath('/projects/other'))).toBe(false)
  })

  it('sagt den Fenstern der Umgebung jeden neuen Stand des Lesens, anderen nicht (workflows/76)', async () => {
    const { contributions, world, activate, route, page, other } = setUp()
    contributions.environmentOpened(root)
    activate()
    await settled()
    world.reply = { reason: 'signed-out' }
    await route.call(pullRequests.readNow, undefined, page)
    const sent = page.send.mock.calls.filter(([channel]) => channel === 'pull-requests.watch-changed')
    expect(sent.map(([, state]) => state)).toEqual([
      { on: true, at: null },
      { on: true, at: expect.any(Number) },
      { on: true, at: expect.any(Number), reason: 'signed-out' }
    ])
    expect(other.send).not.toHaveBeenCalled()
  })

  it('meldet jede Art von Änderung mit ihrer Nutzlast, einen Fork nie', async () => {
    const { contributions, world, events, activate, route } = setUp()
    contributions.environmentOpened(root)
    activate()
    await settled()
    const reviews = [{ id: 'r1', verdict: 'changes' as const, commit: null }]
    const ready = { draft: false, labels: labels('ready-for-dev'), checks: 'passed' as const, reviews }
    world.reply = pullsRead([pull(1, { open: false, merged: true }), pull(2, ready), pull(3, { ...ready, fork: true })])
    await route.call(pullRequests.readNow, undefined, fakePage(1))
    const ids = { environment: root, number: '2', branch: 'feature/2', base: 'main', commit: 'a'.repeat(40) }
    expectEvent(events, 'pull-requests.merged', { number: '1' })
    expectEvent(events, 'pull-requests.opened', ids)
    expectEvent(events, 'pull-requests.ready-for-review', ids)
    expectEvent(events, 'pull-requests.label-added', { ...ids, label: 'ready-for-dev' })
    expectEvent(events, 'pull-requests.checks-finished', { ...ids, result: 'passed' })
    expectEvent(events, 'pull-requests.review-submitted', { ...ids, verdict: 'changes' })
    expect(events.names().filter((name) => name.startsWith('pull-requests.'))).toHaveLength(6)
  })

  it('eine Synchronisierung von Hand meldet die Änderung, der nächste Durchgang nicht noch einmal', async () => {
    const { contributions, world, events, activate, route, watched } = setUp()
    contributions.environmentOpened(root)
    activate()
    await settled()
    world.reply = pullsRead([pull(1, { draft: false })])
    const synced = await route.call(pullRequests.sync, undefined, fakePage(1))
    expect(synced).toHaveProperty('value')
    await settled()
    expect(watched).toHaveBeenCalledTimes(2)
    expectEvent(events, 'pull-requests.ready-for-review', { number: '1' })
    await route.call(pullRequests.readNow, undefined, fakePage(1))
    expect(expectEvent(events, 'pull-requests.ready-for-review', { number: '1' })).toHaveLength(1)
  })
})
