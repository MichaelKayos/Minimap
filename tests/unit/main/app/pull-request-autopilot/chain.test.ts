/**
 * Die drei Vorlagen nebeneinander (workflows/77), mit gestelltem GitHub und gestellter Session: vom Label
 * `ready-for-dev` bis zum Entwurf der Retro ohne Klick, ein Befund, und was nach dem Merge geschieht, auch wenn die App
 * dabei zu war.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { UNATTENDED_DENIED } from '@src/shared/cli-calls/claude-runs'
import { commitOf, labels, pull } from '@tests/fakes/watched-pulls'
import { chain, dev, done, MINUTE, only } from './chain-harness'
import { machine } from './harness'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

describe('Die Kette', () => {
  it('läuft ohne Klick von ready-for-dev bis zum Entwurf der Retro; deren Merge startet nichts', async () => {
    const { activated, world, read, tick, start, sent, rests, ends, run, ids } = await chain()
    expect(activated).toEqual([{ ok: true }, { ok: true }, { ok: true }])
    await read(pull(2, { labels: dev }))
    await sent('implement', 1)
    // „Umsetzen“ nimmt den Entwurf weg, die CI läuft noch: „Review“ wartet, das Ereignis bleibt.
    const ready = { labels: dev, draft: false }
    await read(pull(2, { ...ready, checks: 'running' }))
    await tick()
    expect(ids()).toEqual(['implement'])
    await rests(pull(2, { ...ready, checks: 'passed' }))
    await ends('implement')
    await sent('review', 2)
    expect(start.mock.calls[1]?.[0]).toContainEqual(expect.stringContaining('Prüfe den Pull Request 2'))
    const reviewed = { ...ready, checks: 'passed' as const, ...done() }
    await rests(pull(2, reviewed))
    await ends('review')
    expect(ids()).toHaveLength(2)
    // Der Mensch mergt; GitHub löscht den Branch.
    await read(pull(2, { ...reviewed, open: false, merged: true }))
    await sent('retro', 3)
    expect(run('retro')).toMatchObject({ pull: { number: '2', branch: 'feature/2', mergedInto: 'main' } })
    const branch = 'retro/pr-2' as WatchedPull['branch']
    const retro = pull(9, { branch, createdAt: Date.now() })
    await rests(retro)
    await ends('retro')
    // Jetzt mergt jemand den Entwurf der Retro.
    await read({ ...retro, draft: false, open: false, merged: true })
    await tick()
    expect(ids()).toHaveLength(3)
    expect(world.pulls).toHaveLength(1)
    for (const [args] of start.mock.calls) expect(args).toEqual(expect.arrayContaining([...UNATTENDED_DENIED]))
    expect(UNATTENDED_DENIED).toEqual(expect.arrayContaining(['Bash(gh pr merge *)', 'PowerShell(gh pr merge *)']))
  })

  it('braucht dich nach einem Befund, und „Umsetzen“ startet nicht von selbst', async () => {
    const { read, tick, start, sent, rests, needsYou, ids } = await chain()
    await read(pull(2, { labels: dev }))
    await sent('implement', 1)
    const ready = pull(2, { labels: dev, draft: false, checks: 'passed' })
    await rests(ready)
    await sent('review', 2)
    // Der Kommentar steht am Pull Request, er ist wieder ein Entwurf und trägt kein `done`.
    await rests({ ...ready, draft: true })
    await vi.waitFor(() => expect(needsYou('review')).toBe(true))
    await tick()
    expect(ids()).toEqual(['review', 'implement'])
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('läuft nach einem Befund ein zweites Mal durch „Umsetzen“, neben den ruhenden Sessions', async () => {
    const { read, label, cancel, start, sent, rests, needsYou, ids, sessions } = await chain()
    await read(pull(2, { labels: dev }))
    await sent('implement', 1)
    const ready = pull(2, { labels: dev, draft: false, checks: 'passed' })
    await rests(ready)
    await sent('review', 2)
    await rests({ ...ready, draft: true })
    await vi.waitFor(() => expect(needsYou('review')).toBe(true))
    // Der Mensch nimmt den Befund an, beendet den Lauf und gibt den Pull Request noch einmal frei.
    expect(await cancel()).not.toHaveProperty('reason')
    await label(2)
    await sent('implement', 3)
    expect(ids()).toEqual(['implement', 'review', 'implement'])
    expect(sessions.rows.map(({ status }) => status)).toEqual(['free', 'free', 'running'])
    expect(new Set(start.mock.calls.map(([, { cwd }]) => cwd)).size).toBe(1)
  })

  it('wartet mit „Review“, wenn jemand nach dem Lauf in die alte Session schreibt', async () => {
    const { world, read, tick, start, sent, rests, state, sessions } = await chain()
    await read(pull(2, { labels: dev }))
    await sent('implement', 1)
    const ready = pull(2, { labels: dev, draft: false, checks: 'passed' })
    world.loading = true
    await rests(ready)
    vi.setSystemTime(Date.now() + MINUTE)
    sessions.set('resting')
    world.loading = false
    await vi.waitFor(async () => {
      await tick()
      expect(state('review')?.status).toBe('blocked')
    })
    expect(start).toHaveBeenCalledTimes(1)
  })
})

describe('Ein altes Ergebnis des Reviews', () => {
  const ready = { draft: false, checks: 'passed' as const }

  it.each([
    ['ein Label von vor dem Schritt', () => ({ labeledAt: new Map([['done', Date.now() - 10 * MINUTE]]) })],
    ['ein neues Label nach einem weiteren Commit', () => ({ ...done(), commit: commitOf('b') })]
  ])('zählt nicht: %s', async (_, changes) => {
    const { read, sent, rests, needsYou } = await chain({ definitions: only('review') })
    await read(pull(2, { ...ready, labels: labels('done') }))
    await sent('review', 1)
    await rests(pull(2, { ...ready, labels: labels('done'), ...changes() }))
    await vi.waitFor(() => expect(needsYou('review')).toBe(true))
  })

  it('schickt keinen Auftrag, wenn der Commit im Worktree nicht lesbar ist', async () => {
    const { world, read, start, state } = await chain({ definitions: only('review') })
    world.head = undefined
    await read(pull(2, ready))
    await vi.waitFor(() => expect(state('review')?.status).toBe('failed'))
    expect(start).not.toHaveBeenCalled()
  })
})

describe('Ein Merge, während die App zu war', () => {
  const merged = pull(2, { draft: false, open: false, merged: true })
  const retro = { definitions: only('retro') }

  it('startet die Retro nach dem Öffnen genau einmal', async () => {
    const known = machine()
    const before = await chain({ ...retro, machine: known })
    before.quit()
    const after = await chain({ ...retro, machine: known, pulls: [merged] })
    await after.sent('retro', 1)
    await after.read(pull(3))
    await after.tick()
    expect(after.ids()).toEqual(['retro'])
  })

  it('geht nicht verloren, wenn das Ereignis vor dem Fenster kam und GitHub ihn danach nicht mehr nennt', async () => {
    const known = machine()
    const { world, read, quit } = await chain({ ...retro, machine: known })
    world.gone = true
    await read(merged)
    quit()
    const after = await chain({ ...retro, machine: known, pulls: [] })
    await after.app.monitor.open(after.page)
    expect(after.ids()).toEqual([])
    expect(after.watched.mock.lastCall?.[1]?.open).not.toContain(2)
    await after.read(merged)
    expect(after.watched.mock.lastCall?.[1]?.open).toContain(2)
    await after.sent('retro', 1)
    expect(after.ids()).toEqual(['retro'])
  })

  it('wartet, solange die Zuweisung nicht lesbar ist, und startet dann', async () => {
    const { read, sent, ids, tick } = await chain(retro)
    await read({ ...merged, assignees: null })
    await tick()
    expect(ids()).toEqual([])
    await read(merged)
    await sent('retro', 1)
  })

  it('startet nichts, wenn er jemand anderem gehörte', async () => {
    const { read, tick, ids } = await chain(retro)
    await read({ ...merged, assignees: ['alex'] })
    await tick()
    expect(ids()).toEqual([])
  })

  it('startet nach dem Merge kein Review mehr, auch wenn er bis dahin ein Entwurf war', async () => {
    const { read, tick, ids } = await chain({ definitions: only('review') })
    await read(merged)
    await tick()
    expect(ids()).toEqual([])
  })

  it('erkennt den Pull Request der Retro nach einem Neustart und von einem anderen Rechner', async () => {
    const branch = 'retro/pr-2' as WatchedPull['branch']
    const known = machine()
    const before = await chain({ ...retro, machine: known, pulls: [pull(9, { branch })] })
    before.quit()
    const after = await chain({ ...retro, machine: known, pulls: [pull(9, { branch, open: false, merged: true })] })
    await after.tick()
    expect(after.ids()).toEqual([])
  })
})
