/** Mehrere Rechner am selben Repository (workflows/85, ADR 0052): Nur mit dem Anspruch auf GitHub startet ein Lauf. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { labels, pull, repository } from '@tests/fakes/watched-pulls'
import { chain, only } from './chain-harness'
import { machine, setUp } from './harness'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

const home = { machineId: 'id-Zuhause', machine: 'Zuhause' }
const ready = (number: number) => pull(number, { labels: labels('ready-for-dev') })
const numbers = ({ runs }: Pick<Awaited<ReturnType<typeof setUp>>, 'runs'>) => runs().map((run) => run.pull?.number)

describe('Anspruch vor dem Start', () => {
  it('startet auf zwei Rechnern mit demselben Konto zugleich genau einen Lauf', async () => {
    const github = fakeGitHubClaims()
    const office = await setUp({ github, machine: machine('Büro') })
    const other = await setUp({ github, machine: machine('Zuhause') })
    let waiting = 2
    const gates: (() => void)[] = []
    // Beide haben „frei“ gelesen, bevor einer schreibt.
    github.world.before = async ({ path }) => {
      if (path !== 'git/tags') return
      if (--waiting === 0) gates.splice(0).forEach((open) => open())
      else await new Promise<void>((open) => gates.push(open))
    }
    await Promise.all([office.label(2), other.label(2)])
    await vi.waitFor(() => expect(office.start.mock.calls.length + other.start.mock.calls.length).toBe(1))
    await Promise.all([office.tick(), other.tick()])
    expect([...numbers(office), ...numbers(other)]).toEqual(['2'])
    const [winner, loser] = office.runs().length ? [office, other] : [other, office]
    expect(github.holder(2)).toBe(winner === office ? 'Büro' : 'Zuhause')
    expect(loser.row()).toMatchObject({ queued: 1, claim: { pull: 2, reason: 'claimed', machine: github.holder(2) } })
    expect(winner.row()?.claim).toBeUndefined()
  })

  it('schreibt von selbst nur das Tag-Objekt und die eine Referenz, und erst zum Start', async () => {
    const { github, read, label, runs } = await setUp()
    await read(pull(2), pull(3))
    expect(github.writes()).toEqual([])
    await label(2)
    await vi.waitFor(() => expect(runs()).toHaveLength(1))
    expect(github.writes()).toEqual(['POST git/tags', 'POST git/refs'])
    expect(github.calls.find(({ path }) => path === 'git/refs')?.fields['ref']).toBe('refs/minimap/claims/pr-2')
  })

  it('beansprucht nichts, was aus anderem Grund nicht startet', async () => {
    const { github, label, runs } = await setUp()
    await label(2, { assignees: ['lee'] })
    await label(3, { fork: true })
    expect(runs()).toEqual([])
    expect(github.writes()).toEqual([])
  })

  it('beansprucht einen zweiten erst, wenn unter „Gleichzeitig“ Platz ist', async () => {
    const { github, read, tick, row } = await setUp()
    await read(ready(2), ready(3))
    await tick()
    expect(github.holder(2)).toBe('Büro')
    expect(github.holder(3)).toBeUndefined()
    expect(row()).toMatchObject({ queued: 1 })
    expect(row()?.claim).toBeUndefined()
  })

  it('hält mit einem fremden Anspruch keinen späteren Pull Request auf', async () => {
    const github = fakeGitHubClaims()
    github.claim(2, home)
    const context = await setUp({ github })
    await context.read(ready(2), ready(3))
    await vi.waitFor(() => expect(numbers(context)).toEqual(['3']))
    expect(context.row()).toMatchObject({ queued: 1, claim: { pull: 2, reason: 'claimed', machine: 'Zuhause' } })
  })

  it('fragt GitHub für ein wartendes nicht in jedem Takt', async () => {
    const github = fakeGitHubClaims()
    github.claim(2, home)
    const { label, tick } = await setUp({ github })
    await label(2)
    github.calls.splice(0)
    for (let count = 0; count < 5; count++) await tick()
    expect(github.calls).toEqual([])
  })

  it('startet, nachdem ein Mensch den fremden Anspruch freigab', async () => {
    const github = fakeGitHubClaims()
    const tag = github.claim(2, home)
    const context = await setUp({ github })
    await context.label(2)
    expect(context.runs()).toEqual([])
    const input = { repository, number: 2 }
    const shown = await context.route.call(pullRequests.claim, input, context.page)
    expect(shown).toMatchObject({ value: { tag, machine: 'Zuhause', own: false } })
    const claim = { ...input, tag: 'value' in shown && shown.value ? shown.value.tag : ('' as never) }
    expect(await context.route.call(pullRequests.releaseClaim, claim, context.page)).toEqual({ value: null })
    await context.tick()
    await vi.waitFor(() => expect(numbers(context)).toEqual(['2']))
    expect(github.holder(2)).toBe('Büro')
    expect(context.row()?.claim).toBeUndefined()
  })

  it('streicht ein wartendes, wenn der Pull Request geschlossen wird', async () => {
    const github = fakeGitHubClaims()
    github.claim(2, home)
    const { label, read, tick, row, runs } = await setUp({ github })
    await label(2)
    await read(pull(2, { open: false }))
    await tick()
    expect(row()).toMatchObject({ queued: 0 })
    expect(runs()).toEqual([])
  })

  it.each([
    ['offline', 'offline'],
    ['signed-out', 'signed-out'],
    ['rate-limit', 'rate-limit'],
    ['forbidden', 'forbidden'],
    ['hidden', 'forbidden'],
    ['unavailable', 'unavailable']
  ] as const)('startet nicht bei %s, nennt den Grund und holt es später nach', async (failure, reason) => {
    const context = await setUp()
    const { github, label, read, tick, runs, row, changed } = context
    github.world.fails = ({ method }) => (method === 'POST' ? failure : undefined)
    await label(2)
    await tick()
    expect(runs()).toEqual([])
    expect(row()).toMatchObject({ status: 'active', queued: 1, claim: { pull: 2, reason } })
    expect(changed).toHaveBeenLastCalledWith('')
    const attempts = github.writes().length
    await tick()
    expect(github.writes()).toHaveLength(attempts)
    github.world.fails = () => undefined
    await read(ready(2))
    await tick()
    await vi.waitFor(() => expect(numbers(context)).toEqual(['2']))
    expect(row()?.claim).toBeUndefined()
  })

  it('startet trotz ausgebliebener Antwort, wenn die eigene Markierung steht', async () => {
    const context = await setUp()
    context.github.world.lost = ({ path }) => (path === 'git/refs' ? 'timeout' : undefined)
    await context.label(2)
    await vi.waitFor(() => expect(numbers(context)).toEqual(['2']))
  })

  it('startet nicht mehr, wenn das Fenster beim Beanspruchen zuging; der Anspruch bleibt der eigene', async () => {
    const context = await setUp()
    context.github.world.before = async ({ path }) => {
      if (path === 'git/refs') context.world.gone = true
    }
    await context.label(2)
    expect(context.runs()).toEqual([])
    expect(context.github.holder(2)).toBe('Büro')
    context.world.gone = false
    await context.tick()
    await vi.waitFor(() => expect(numbers(context)).toEqual(['2']))
  })

  it('startet von Hand auch ohne Anspruch', async () => {
    const github = fakeGitHubClaims()
    github.claim(2, home)
    const { app, page, input, runs } = await setUp({ github })
    await app.monitor.start({ ...input, values: { ...input.values, 'start.pr': '2' } }, page)
    expect(runs()).toHaveLength(1)
    expect(github.writes()).toEqual([])
  })
})

describe('Nach dem Merge', () => {
  const merged = pull(2, { draft: false, open: false, merged: true })
  const retro = (github = fakeGitHubClaims()) => chain({ definitions: only('retro'), pulls: [pull(2)], github })

  it('startet die Retro nur auf dem Rechner mit dem Anspruch, auf den anderen verfällt sie', async () => {
    const github = fakeGitHubClaims()
    github.claim(2, home)
    const { read, tick, runs, row } = await retro(github)
    await read(merged)
    await tick()
    expect(runs()).toEqual([])
    expect(row()).toMatchObject({ queued: 0 })
  })

  it.each([
    ['ohne Anspruch und setzt ihn', undefined],
    ['mit dem eigenen', { machineId: 'id-Büro', machine: 'Büro' }]
  ])('startet die Retro %s', async (_name, holder) => {
    const github = fakeGitHubClaims()
    if (holder) github.claim(2, holder)
    const { read, sent } = await retro(github)
    await read(merged)
    await sent('retro', 1)
    expect(github.holder(2)).toBe('Büro')
    expect(github.writes()).toHaveLength(holder ? 0 : 2)
  })
})
