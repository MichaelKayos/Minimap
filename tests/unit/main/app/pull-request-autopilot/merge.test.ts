/** Der Mensch mergt sofort nach `done` (workflows/77), bevor Minimap das Ergebnis des Reviews festgestellt hat. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { commitOf, labels, pull } from '@tests/fakes/watched-pulls'
import { chain, done, MINUTE, only } from './chain-harness'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

const ready = { draft: false, checks: 'passed' as const }
const merged = { ...ready, open: false, merged: true }
const pair = [...only('review'), ...only('retro')]

/** Ein laufendes Review an Pull Request 2; die Session arbeitet noch. */
async function reviewing() {
  const context = await chain({ definitions: pair, pulls: [pull(2)] })
  await context.read(pull(2, ready))
  await context.sent('review', 1)
  return context
}

describe('Der Merge direkt nach done', () => {
  it('erfüllt das Review auch vor dem Ende der Session, und die Retro wartet nicht darauf', async () => {
    const { read, ends, sent, watched, tick, sessions } = await reviewing()
    const result = pull(2, { ...merged, ...done() })
    await read(result)
    // Die Retro arbeitet in einem eigenen Worktree, während die Session des Reviews noch läuft.
    await sent('retro', 2)
    // Der Pull Request ist längst nicht mehr offen; gelesen wird er weiter, solange der Schritt ihn prüft.
    await read(result)
    await read(result)
    expect(watched.mock.lastCall?.[1]?.open).toContain(2)
    sessions.set('resting', 0)
    await tick()
    vi.setSystemTime(Date.now() + 2 * MINUTE)
    await read(result)
    await tick()
    await ends('review')
  })

  it('erfüllt das Review auch während der zwei Minuten Ruhe', async () => {
    const { world, read, tick, ends, sent } = await reviewing()
    const result = { ...ready, ...done() }
    world.session = 'resting'
    await read(pull(2, result))
    await tick()
    vi.setSystemTime(Date.now() + MINUTE)
    await read(pull(2, { ...result, ...merged }))
    await tick()
    vi.setSystemTime(Date.now() + 2 * MINUTE)
    await tick()
    await tick()
    await ends('review')
    await sent('retro', 2)
  })

  it.each<[string, () => Partial<WatchedPull>]>([
    ['ohne das Label', () => ({})],
    ['mit einem alten Label', () => ({ labels: labels('done'), labeledAt: new Map([['done', 0]]) })],
    ['mit einem Commit nach dem Review', () => ({ ...done(), commit: commitOf('b') })],
    ['mit roter CI', () => ({ ...done(), checks: 'failed' as const })],
    ['geschlossen ohne Merge', () => ({ ...done(), merged: false })]
  ])('erfüllt es nicht: %s', async (_name, changes) => {
    const { rests, needsYou } = await reviewing()
    await rests(pull(2, { ...merged, ...changes() }))
    await vi.waitFor(() => expect(needsYou('review')).toBe(true))
  })

  it('startet die Retro auch, wenn das Review nach einem Befund noch auf dich wartet', async () => {
    const { read, rests, needsYou, sent } = await reviewing()
    await rests(pull(2, { checks: 'passed' }))
    await vi.waitFor(() => expect(needsYou('review')).toBe(true))
    await read(pull(2, merged))
    await sent('retro', 2)
  })
})
