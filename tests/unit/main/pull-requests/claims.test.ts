/** Der Anspruch dieses Rechners (workflows/85, ADR 0052): nehmen, erkennen, freigeben, aufräumen. */
import { describe, expect, it } from 'vitest'
import { CLAIM_KEPT, createPullRequestClaims, UNREAD_WAIT } from '@src/main/pull-requests/claims'
import { absolutePath } from '@src/shared/brands'
import type { MachineLabel } from '@src/shared/costs/team-snapshot'
import type { PullClaim } from '@src/shared/pull-request-claim'
import { stackRank } from '@src/shared/workflows/autopilots/stack'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { labels, pull, repository } from '@tests/fakes/watched-pulls'

const root = absolutePath('/projects/demo')
const now = 100 * 24 * 60 * 60_000
const home = { machineId: 'id-2', machine: 'Zuhause' }

function rechner(github: ReturnType<typeof fakeGitHubClaims>, id = 'id-1', label = 'Büro') {
  const world = { machine: { machineId: id, label } as MachineLabel | undefined }
  const remote = github.remote()
  const claims = createPullRequestClaims({
    remote: async () => ({ value: remote }),
    machine: () => world.machine,
    readings: () => [],
    limit: () => 50,
    now: () => now
  })
  const { port } = claims
  const known = (number: number) => port.latest(root)?.claims.find((claim) => claim.number === number)
  return {
    ...claims,
    world,
    known,
    take: (number: number) => port.take(root, number, stackRank([], 0)),
    latest: () => port.latest(root)
  }
}

describe('Einen Pull Request beanspruchen', () => {
  it('setzt die Markierung, und beim nächsten Mal schreibt er nichts mehr', async () => {
    const github = fakeGitHubClaims()
    const { take, known } = rechner(github)
    expect(await take(12)).toBe(true)
    expect(await take(12)).toBe(true)
    expect(github.writes()).toEqual(['POST git/tags', 'POST git/refs'])
    expect(known(12)).toMatchObject({ number: 12, machine: 'Büro', since: now, own: true })
  })

  it('gibt ihn von zwei Rechnern zugleich genau einem', async () => {
    const github = fakeGitHubClaims()
    const both = [rechner(github), rechner(github, 'id-2', 'Zuhause')] as const
    // Beide lesen „frei“, bevor einer schreibt.
    let waiting = 2
    const gates: (() => void)[] = []
    github.world.before = async ({ path }) => {
      if (path !== 'git/tags') return
      if (--waiting === 0) gates.splice(0).forEach((open) => open())
      else await new Promise<void>((open) => gates.push(open))
    }
    const taken = await Promise.all(both.map(({ take }) => take(12)))
    expect(taken.filter(Boolean)).toHaveLength(1)
    const [winner, loser] = taken[0] ? both : [both[1], both[0]]
    expect(github.holder(12)).toBe(winner.world.machine?.label)
    expect(loser.known(12)).toMatchObject({ own: false, machine: winner.world.machine?.label })
  })

  it('erkennt ihn nach einem neuen Namen weiter als den eigenen, einen gleichen Namen nicht', async () => {
    const github = fakeGitHubClaims()
    const { take, world, known } = rechner(github)
    await take(12)
    world.machine = { machineId: 'id-1', label: 'Werkstatt' }
    expect(await take(12)).toBe(true)
    expect(known(12)).toMatchObject({ own: true, machine: 'Büro' })
    expect(await rechner(github, 'id-9', 'Büro').take(12)).toBe(false)
  })

  it('nimmt eine unlesbare Markierung als fremd, von einem unbekannten Rechner', async () => {
    const github = fakeGitHubClaims()
    github.claim(12, 'unlesbar')
    const { take, known } = rechner(github)
    expect(await take(12)).toBe(false)
    expect(known(12)).toMatchObject({ own: false, machine: null, since: null })
    expect(github.writes()).toEqual([])
  })

  it.each(['timeout', 'unavailable'] as const)(
    'startet, wenn die Antwort ausblieb (%s), die Markierung aber steht',
    async (reason) => {
      const github = fakeGitHubClaims()
      github.world.lost = ({ path }) => (path === 'git/refs' ? reason : undefined)
      expect(await rechner(github).take(12)).toBe(true)
      expect(github.writes()).toEqual(['POST git/tags', 'POST git/refs'])
    }
  )

  it('startet nicht, wenn die Antwort ausblieb und nichts dort steht, und versucht es nicht noch einmal', async () => {
    const github = fakeGitHubClaims()
    github.world.fails = ({ path }) => (path === 'git/refs' ? 'timeout' : undefined)
    const { take, latest } = rechner(github)
    expect(await take(12)).toBe(false)
    expect(latest()?.problem).toBe('offline')
    expect(github.writes()).toEqual(['POST git/tags', 'POST git/refs'])
  })

  it.each(['offline', 'signed-out', 'rate-limit', 'forbidden'] as const)(
    'nennt %s für alle Pull Requests, bis das nächste Lesen gelingt',
    async (reason) => {
      const github = fakeGitHubClaims()
      github.world.fails = ({ method }) => (method === 'POST' ? reason : undefined)
      const { take, latest, refresh } = rechner(github)
      expect(await take(12)).toBe(false)
      expect(latest()).toMatchObject({ problem: reason, claims: [] })
      await refresh(root)
      expect(latest()?.problem).toBeUndefined()
    }
  )

  it('hält einen Fehler an einem Pull Request nicht für einen an allen', async () => {
    const github = fakeGitHubClaims()
    github.world.fails = ({ path }) => (path === 'pulls/12' ? 'unavailable' : undefined)
    const { take, latest } = rechner(github)
    expect(await take(12)).toBe(false)
    expect(latest()?.problem).toBeUndefined()
    expect(latest()?.problems).toEqual(new Map([[12, 'unavailable']]))
    expect(await take(13)).toBe(true)
  })

  it('setzt ohne gespeicherte Kennung keinen: Nach einem Neustart wäre er fremd', async () => {
    const github = fakeGitHubClaims()
    const { take, world, latest } = rechner(github)
    world.machine = undefined
    expect(await take(12)).toBe(false)
    expect(latest()?.problems.get(12)).toBe('unavailable')
    expect(github.writes()).toEqual([])
  })

  it('nennt ein fehlendes Repository', async () => {
    const claims = createPullRequestClaims({
      remote: async () => ({ reason: 'no-repository' }),
      machine: () => undefined,
      readings: () => [],
      limit: () => 1
    })
    expect(await claims.port.take(root, 12, stackRank([], 0))).toBe(false)
    expect(claims.port.latest(root)?.problem).toBe('no-repository')
  })
})

describe('Alle Ansprüche lesen', () => {
  it('kostet einen Aufruf für alle; ein Fehler behält die bekannten', async () => {
    const github = fakeGitHubClaims()
    github.claim(12, home)
    const { refresh, latest, known } = rechner(github)
    await refresh(root)
    github.calls.splice(0)
    await refresh(root)
    expect(github.calls).toHaveLength(1)
    github.world.fails = () => 'offline'
    await refresh(root)
    expect(latest()?.problem).toBe('offline')
    expect(known(12)).toMatchObject({ machine: 'Zuhause', own: false })
  })
})

describe('Die Grenze des Rechners', () => {
  const other = absolutePath('/projects/zweites')
  const rank = stackRank([], 0)

  /** Zwei Umgebungen an zwei Repositorys, ein Platz; an der zweiten scheitert das Lesen, solange `reason` steht. */
  function zwei(reason?: 'offline' | 'no-repository') {
    const [first, second] = [fakeGitHubClaims(), fakeGitHubClaims()]
    const remotes = { [root]: first.remote(), [other]: { ...second.remote(), repository: 'org/andere' } }
    const world = {
      second: reason,
      now,
      since: now,
      pulls: [pull(1), pull(2)] as ReturnType<typeof pull>[] | undefined
    }
    const claims = createPullRequestClaims({
      remote: async (path) => (path === other && world.second ? { reason: world.second } : { value: remotes[path]! }),
      machine: () => ({ machineId: 'id-1', label: 'Büro' }),
      readings: () => [
        [root, [pull(1), pull(2)], now],
        [other, world.pulls, world.since]
      ],
      limit: () => 1,
      now: () => world.now
    })
    return { ...claims, world, second }
  }

  it('nimmt nichts Neues, solange eine Umgebung ihre Ansprüche noch nicht lesen konnte', async () => {
    const { port, refresh, world } = zwei('offline')
    await refresh(root)
    expect(port.place(root, 1, rank)).toBe('unread')
    await refresh(other)
    world.now = now + UNREAD_WAIT - 1
    expect(port.place(root, 1, rank)).toBe('unread')
    world.second = undefined
    await refresh(other)
    expect(port.place(root, 1, rank)).toBe('free')
    // Danach gelten die bekannten auch über einen Fehler hinweg.
    world.second = 'offline'
    await refresh(other)
    expect(port.place(root, 1, rank)).toBe('free')
  })

  it.each([
    ['ihre Pull Requests', undefined],
    ['nur ihre Ansprüche', [pull(1), pull(2)]]
  ])(
    'wartet auf eine Umgebung, die %s nie las, nur eine Weile; in ihr selbst startet weiter nichts',
    async (_, pulls) => {
      const { port, refresh, world, second } = zwei('offline')
      world.pulls = pulls
      await refresh(root)
      world.now = now + UNREAD_WAIT
      expect(port.place(other, 1, rank)).toBe('unread')
      expect(await port.take(other, 1, rank)).toBe(false)
      expect(second.writes()).toEqual([])
      expect(await port.take(root, 1, rank)).toBe(true)
    }
  )

  it('zählt nach der Frist, was ein spätes Lesen findet, und behält es über einen Fehler', async () => {
    const { port, refresh, world, second } = zwei('offline')
    second.claim(1, { machineId: 'id-1', machine: 'Büro' })
    await refresh(root)
    await refresh(other)
    world.now = now + UNREAD_WAIT
    expect(port.place(root, 1, rank)).toBe('free')
    for (const reason of [undefined, 'offline'] as const) {
      world.second = reason
      await refresh(other)
      expect(port.place(root, 1, rank)).toBe('full')
    }
  })

  it('wartet von vorn, wenn in der Umgebung neu etwas zuhört', async () => {
    const { port, refresh, world } = zwei('offline')
    world.pulls = undefined
    await refresh(root)
    world.now = now + UNREAD_WAIT
    expect(port.place(root, 1, rank)).toBe('free')
    world.since = world.now
    expect(port.place(root, 2, rank)).toBe('unread')
    world.now += UNREAD_WAIT
    expect(port.place(root, 1, rank)).toBe('free')
  })

  it('zählt einen eigenen nach `done` wieder, sobald `fastlane` neu gesetzt ist', async () => {
    const github = fakeGitHubClaims()
    const remote = github.remote()
    const world = { fastlane: 1 }
    const { port, refresh, stands } = createPullRequestClaims({
      remote: async () => ({ value: remote }),
      machine: () => ({ machineId: 'id-1', label: 'Büro' }),
      readings: () => {
        const labeledAt = new Map([
          ['done', 2],
          ['fastlane', world.fastlane]
        ])
        return [[root, [pull(1, { labels: labels('done', 'fastlane'), labeledAt })], now]]
      },
      limit: () => 5,
      now: () => now
    })
    await refresh(root)
    expect(await port.take(root, 1, rank)).toBe(true)
    expect(stands()).toMatchObject([{ claims: [], fastlane: [] }])
    world.fastlane = 3
    expect(stands()).toMatchObject([{ claims: [{ number: 1 }], fastlane: [repository + '#1'] }])
  })

  it('wartet nicht auf eine Umgebung ohne Repository: Sie hat keine Ansprüche', async () => {
    const { port, refresh } = zwei('no-repository')
    await refresh(root)
    await refresh(other)
    expect(port.place(root, 1, rank)).toBe('free')
  })
})

describe('Freigeben', () => {
  const target = { repository, number: 12 }
  const shown = async ({ read }: ReturnType<typeof rechner>) => {
    const reply = await read(root, target)
    if (!('value' in reply) || !reply.value) throw new Error('kein Anspruch')
    return { ...target, tag: reply.value.tag }
  }

  it.each([
    ['fremden', home],
    ['eigenen', { machineId: 'id-1', machine: 'Büro' }]
  ])('löscht einen %s, danach ist er wieder zu haben', async (_name, holder) => {
    const github = fakeGitHubClaims()
    github.claim(12, holder)
    const one = rechner(github)
    expect(await one.release(root, await shown(one))).toEqual({ value: null })
    expect(github.writes()).toEqual(['DELETE git/refs/minimap/claims/pr-12'])
    expect(one.known(12)).toBeUndefined()
    expect(await one.take(12)).toBe(true)
  })

  it('löscht nichts, wenn inzwischen ein anderer Anspruch dort steht', async () => {
    const github = fakeGitHubClaims()
    github.claim(12, home)
    const one = rechner(github)
    const old = await shown(one)
    github.claim(12, { machineId: 'id-3', machine: 'Labor' })
    expect(await one.release(root, old)).toEqual({ reason: 'stale' })
    expect(github.writes()).toEqual([])
    expect(one.known(12)).toMatchObject({ machine: 'Labor' })
  })

  it('meldet auch einen verschwundenen als veraltet', async () => {
    const github = fakeGitHubClaims()
    github.claim(12, home)
    const one = rechner(github)
    const old = await shown(one)
    github.drop(12)
    expect(await one.release(root, old)).toEqual({ reason: 'stale' })
    expect(await one.read(root, target)).toEqual({ value: null })
  })

  it('rührt ein anderes Repository nicht an und nennt fehlendes Recht', async () => {
    const github = fakeGitHubClaims()
    github.claim(12, home)
    const one = rechner(github)
    const old = await shown(one)
    expect(await one.release(root, { ...old, repository: 'org/anders' })).toEqual({ reason: 'no-repository' })
    expect(await one.read(root, { ...target, repository: 'org/anders' })).toEqual({ reason: 'no-repository' })
    github.world.fails = ({ method }) => (method === 'DELETE' ? 'hidden' : undefined)
    expect(await one.release(root, old)).toEqual({ reason: 'forbidden' })
    expect(one.known(12)).toMatchObject({ machine: 'Zuhause' } satisfies Partial<PullClaim>)
  })
})

describe('Aufräumen', () => {
  const mine = (at: number) => ({ machineId: 'id-1', machine: 'Büro', at })

  it('löscht nur eigene Ansprüche auf Pull Requests, die über 30 Tage geschlossen sind', async () => {
    const github = fakeGitHubClaims()
    github.claim(1, mine(0))
    github.close(1, now - CLAIM_KEPT - 1)
    github.claim(2, mine(0))
    github.close(2, now - CLAIM_KEPT + 60_000)
    github.claim(3, mine(0))
    github.claim(4, { ...home, at: 0 })
    github.close(4, 0)
    github.claim(5, 'unlesbar')
    github.close(5, 0)
    const { refresh, tidy } = rechner(github)
    await refresh(root)
    await tidy(root, () => true)
    expect(github.writes()).toEqual(['DELETE git/refs/minimap/claims/pr-1'])
  })

  it('hört auf, sobald kein Autopilot mehr zuhört', async () => {
    const github = fakeGitHubClaims()
    github.claim(1, mine(0))
    github.close(1, 0)
    const { refresh, tidy } = rechner(github)
    await refresh(root)
    await tidy(root, () => false)
    expect(github.writes()).toEqual([])
  })
})
