/** Der Stand der Pull Requests über `gh api graphql` (workflows/71): eine Anfrage je Seite, Forks, Prüfungen, Gründe. */
import { describe, expect, it, vi } from 'vitest'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { ghFailure } from '@src/main/adapters/github-cli/command'
import { readPulls, type GitHubAsk } from '@src/main/adapters/github-cli/pr-watch'

const repository = 'org/demo'
const head = 'a'.repeat(40)
type Counts = [string, number][]
const rollup = (state: string, runs: Counts = [], statuses: Counts = []) => ({
  state,
  contexts: {
    checkRunCountsByState: runs.map(([name, count]) => ({ state: name, count })),
    statusContextCountsByState: statuses.map(([name, count]) => ({ state: name, count }))
  }
})
function row(number: number, changes: object = {}, checks: ReturnType<typeof rollup> | null = null) {
  return {
    number,
    state: 'OPEN',
    createdAt: '2026-12-20T10:00:00Z',
    isDraft: false,
    isCrossRepository: false,
    headRefName: 'feature/' + number,
    baseRefName: 'main',
    headRefOid: head,
    headRepository: { nameWithOwner: repository },
    labels: { nodes: [{ name: 'ready-for-dev' }] },
    reviews: { nodes: [] },
    commits: { nodes: [{ commit: { oid: head, statusCheckRollup: checks } }] },
    ...changes
  }
}
const page = (nodes: object[], endCursor: string | null = null) => ({
  pageInfo: { hasNextPage: endCursor !== null, endCursor },
  nodes
})
const listed = (newest: number, parts: { open?: object; closed?: object }) => ({
  value: { data: { repository: { nameWithOwner: repository, newest: { nodes: [{ number: newest }] }, ...parts } } }
})
function asking(...replies: Awaited<ReturnType<GitHubAsk>>[]) {
  return vi.fn<GitHubAsk>(async () => replies.shift() ?? { reason: 'unavailable' })
}
async function only(entry: object) {
  const reply = await readPulls(asking(listed(1, { open: page([entry]) })), repository)
  if ('reason' in reply) throw new Error(reply.reason)
  return reply.value.pulls[0]
}

describe('Stand der Pull Requests von GitHub', () => {
  it('braucht im Takt eine Anfrage, ohne Titel, Beschreibung und Kommentare', async () => {
    const closed = page([row(3, { state: 'MERGED' })])
    const ask = asking(listed(7, { open: page([row(4), row(7)]), closed }))
    const reply = await readPulls(ask, repository, { repository, highest: 4, open: [4] })
    expect(ask).toHaveBeenCalledTimes(1)
    expect(reply).toMatchObject({
      value: { repository, highest: 7, pulls: [{ number: 3 }, { number: 4 }, { number: 7 }] }
    })
    const args = ask.mock.calls[0]?.[0] ?? []
    expect(args).toEqual(expect.arrayContaining(['owner=org', 'name=demo', 'open=true', 'closed=true']))
    expect(args.at(-1)).not.toMatch(/\b(title|body|comments)\b/)
  })

  it('nennt je Label, wann es zuletzt gesetzt wurde', async () => {
    const at = (createdAt: string, name = 'done') => ({ createdAt, label: { name } })
    const labeled = { nodes: [at('2026-12-20T10:00:00Z'), at('2026-12-21T10:00:00Z', 'x'), at('2026-12-22T10:00:00Z')] }
    expect((await only(row(1, { labeled })))?.labeledAt.get('done')).toBe(Date.parse('2026-12-22T10:00:00Z'))
    expect((await only(row(1)))?.labeledAt.size).toBe(0)
  })

  it('liest ohne bekannten Stand nur die offenen, über alle Seiten', async () => {
    const ask = asking(listed(9, { open: page([row(1)], 'c1') }), listed(9, { open: page([row(2)]) }))
    const reply = await readPulls(ask, repository)
    expect(reply).toMatchObject({ value: { highest: 9, pulls: [{ number: 1 }, { number: 2 }] } })
    expect(ask.mock.calls[0]?.[0]).toContain('closed=false')
    expect(ask.mock.calls[1]?.[0]).toContain('openAfter=c1')
  })

  it('liest geschlossene, bis die bekannte Nummer erreicht ist, und verschwundene einzeln nach', async () => {
    const state = 'CLOSED'
    const ask = asking(
      listed(9, { open: page([]), closed: page([row(9, { state }), row(8, { state })], 'c1') }),
      listed(9, { closed: page([row(6, { state })], 'c2') }),
      {
        value: {
          data: { repository: { nameWithOwner: repository, p2: row(2, { state: 'MERGED' }), p3: null } },
          errors: [{ type: 'NOT_FOUND' }]
        }
      }
    )
    const reply = await readPulls(ask, repository, { repository, highest: 7, open: [2, 3] })
    expect(ask).toHaveBeenCalledTimes(3)
    expect(ask.mock.calls[1]?.[0]).toEqual(expect.arrayContaining(['open=false', 'closedAfter=c1']))
    expect(reply).toMatchObject({
      value: { pulls: [{ number: 2, merged: true, open: false }, { number: 6 }, { number: 8 }, { number: 9 }] }
    })
  })

  it.each([
    [{}, false],
    [{ isCrossRepository: true, headRepository: { nameWithOwner: 'kim/demo' } }, true],
    [{ isCrossRepository: null }, true],
    [{ headRepository: null }, true],
    [{ headRepository: { nameWithOwner: 'kim/demo' } }, true]
  ])('erkennt einen Fork, im Zweifel ist es einer: %j', async (changes, fork) => {
    expect(await only(row(1, changes))).toMatchObject({ fork })
  })

  it.each([
    [{ totalCount: 2, nodes: [{ login: 'kim' }, { login: 'alex' }] }, ['kim', 'alex']],
    [{ totalCount: 0, nodes: [] }, []],
    [{ totalCount: 2, nodes: [{ login: 'kim' }] }, null],
    [null, null]
  ])('nennt die Zugewiesenen nur vollständig (workflows/74): %j', async (assignees, expected) => {
    expect(await only(row(1, { assignees }))).toMatchObject({ assignees: expected })
  })

  it('nennt den angemeldeten Login, ohne ihn `null` (workflows/74)', async () => {
    const reply = listed(1, { open: page([row(1)]) })
    expect(await readPulls(asking(reply), repository)).toMatchObject({ value: { login: null } })
    const known = { value: { data: { ...reply.value.data, viewer: { login: 'kim' } } } }
    expect(await readPulls(asking(known), repository)).toMatchObject({ value: { login: 'kim' } })
  })

  const partly: Counts = [
    ['FAILURE', 1],
    ['IN_PROGRESS', 1]
  ]
  it.each([
    [null, null],
    [rollup('SUCCESS', [['SUCCESS', 3]]), 'passed'],
    [rollup('FAILURE', [['FAILURE', 1]]), 'failed'],
    [rollup('FAILURE', partly), 'running'],
    [rollup('PENDING', [], [['PENDING', 1]]), 'running']
  ])('nennt die Prüfungen erst beendet, wenn keine mehr läuft: %j', async (checks, expected) => {
    expect(await only(row(1, {}, checks))).toMatchObject({ checks: expected })
  })

  it('zählt Prüfungen eines anderen Kopfs nicht', async () => {
    const commits = { nodes: [{ commit: { oid: 'b'.repeat(40), statusCheckRollup: rollup('SUCCESS') } }] }
    expect(await only(row(1, { commits }))).toMatchObject({ checks: null })
  })

  it('übersetzt Reviews; eine verworfene hat kein Urteil', async () => {
    const nodes = ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].map((state, index) => ({ id: 'r' + index, state }))
    const verdicts = (await only(row(1, { reviews: { nodes } })))?.reviews.map(({ verdict }) => verdict)
    expect(verdicts).toEqual(['approved', 'changes', null])
  })

  it('nennt je Review ihren Commit und je Pull Request, wann er entstand (workflows/73)', async () => {
    const nodes = [
      { id: 'r1', state: 'APPROVED', commit: { oid: 'b'.repeat(40) } },
      { id: 'r2', state: 'APPROVED', commit: null }
    ]
    expect(await only(row(1, { reviews: { nodes } }))).toMatchObject({
      createdAt: Date.parse('2026-12-20T10:00:00Z'),
      reviews: [{ commit: 'b'.repeat(40) }, { commit: null }]
    })
  })

  it('lässt aus, was als Branch oder Label nicht gilt', async () => {
    expect(await only(row(1, { headRefName: 'a b' }))).toBeUndefined()
    const nodes = [{ name: 'a\nb' }, { name: 'gut' }]
    expect(await only(row(1, { labels: { nodes } }))).toMatchObject({ labels: ['gut'] })
  })

  it.each<[Awaited<ReturnType<GitHubAsk>>, string]>([
    [{ reason: 'offline' }, 'offline'],
    [{ value: { errors: [{ type: 'RATE_LIMITED' }] } }, 'rate-limit'],
    [{ value: { data: { repository: null }, errors: [{ type: 'NOT_FOUND' }] } }, 'unavailable'],
    [{ value: 'etwas anderes' }, 'unavailable']
  ])('gibt den Grund weiter: %j', async (reply, reason) => {
    expect(await readPulls(asking(reply), repository)).toEqual({ reason })
  })
})

describe('Warum gh keine Antwort gibt', () => {
  it.each<[unknown, string]>([
    [{ code: 4, stderr: 'To get started with GitHub CLI, please run:  gh auth login' }, 'signed-out'],
    [{ code: 1, stderr: 'gh: Bad credentials (HTTP 401)' }, 'signed-out'],
    [{ code: 1, stderr: 'gh: API rate limit exceeded for user ID 1. (HTTP 403)' }, 'rate-limit'],
    [{ code: 1, stderr: 'error connecting to api.github.com' }, 'offline'],
    [{ code: null, killed: true, stderr: '' }, 'offline'],
    [{ code: 1, stderr: 'gh: Not Found (HTTP 404)' }, 'unavailable'],
    ['kein Objekt', 'unavailable']
  ])('%j', (error, reason) => {
    expect(ghFailure(error)).toEqual({ reason })
  })

  it('nimmt eine Antwort von GraphQL auch dann, wenn gh mit einem Fehler endet', () => {
    const answer = { data: { repository: null }, errors: [{ type: 'RATE_LIMITED' }] }
    expect(ghFailure({ code: 1, stdout: JSON.stringify(answer), stderr: 'gh: rate limit' })).toEqual({ value: answer })
  })
})

describe('Stand der Pull Requests einer Umgebung', () => {
  const setUp = (origin: string) => {
    const gh = vi.fn(async (_args: string[]): Promise<unknown> => listed(1, { open: page([row(1)]) }).value)
    const runGit = async () => ({ exitCode: 0, stdout: origin + '\n', stderr: '' })
    return { gh, git: createPullRequestGit({ runGit }, createGitHubClient(gh)) }
  }

  it('nimmt das Repository aus origin; ein bekannter Stand eines anderen gilt nicht', async () => {
    const { gh, git } = setUp('git@github.com:org/demo.git')
    const known = { repository: 'org/anders', highest: 5, open: [5] }
    expect(await git.watched('/repo', known)).toMatchObject({ value: { repository, highest: 1 } })
    expect(gh).toHaveBeenCalledTimes(1)
    expect(gh.mock.calls[0]?.[0]).toContain('closed=false')
  })

  it('nennt ein fehlendes GitHub-Remote und eine ausbleibende Antwort', async () => {
    const { gh, git } = setUp('https://example.invalid/org/demo.git')
    expect(await git.watched('/repo')).toEqual({ reason: 'no-repository' })
    expect(gh).not.toHaveBeenCalled()
    const silent = setUp('git@github.com:org/demo.git')
    silent.gh.mockResolvedValue(undefined)
    expect(await silent.git.watched('/repo')).toEqual({ reason: 'unavailable' })
  })
})
