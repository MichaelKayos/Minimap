// Der leichte Abgleich für eine offene Liste (remote-control/19), gegen nachgestellte Antworten von `gh`.
import { describe, expect, it, vi } from 'vitest'
import { commitTexts, refreshPulls } from '@src/main/adapters/github-cli/refresh'
import type { GitHubCall } from '@src/main/adapters/github-cli/command'
import { item } from '@src/main/adapters/github-cli/pr-remote'

const repository = 'org/demo'
const entry = (number: number, state: 'open' | 'closed' = 'open', head = 'a') => ({
  number,
  title: 'PR ' + number,
  body: null,
  draft: true,
  state,
  merged_at: state === 'closed' ? '2026-12-24T10:00:00Z' : null,
  user: { login: 'kim' },
  assignees: [],
  labels: [],
  head: { ref: 'b' + number, sha: head.repeat(40), repo: null },
  base: { ref: 'main', sha: 'f'.repeat(40), repo: { full_name: repository } }
})
type Answers = Record<string, unknown>
/** Der Pfad steht nach `api --hostname github.com`. */
const github = (answers: Answers) =>
  vi.fn<GitHubCall>(async (args) => answers[args[0] === 'auth' ? 'auth' : args[3]!.split('?')[0]!])

describe('offene Pull Requests', () => {
  it('holt nur die offenen und liest nach, was seit dem letzten Stand verschwand', async () => {
    const gh = github({
      user: { login: 'kim' },
      'repos/org/demo/pulls': [entry(1), entry(3)],
      'repos/org/demo/pulls/2': entry(2, 'closed')
    })
    const known = [item(repository, entry(1)), item(repository, entry(2)), item(repository, entry(9, 'closed'))]
    const read = await refreshPulls(gh, repository, known)
    expect('value' in read && read.value.items.map((pr) => [pr.platform?.number, pr.merged])).toEqual([
      [1, false],
      [3, false],
      [2, true],
      [9, true]
    ])
    const paths = gh.mock.calls.map(([args]) => args[3])
    expect(paths.filter((path) => path?.includes('state='))).toEqual([expect.stringContaining('state=open')])
    expect(paths).not.toContain('repos/org/demo/pulls/9')
  })

  it('behält für denselben Commit die Prüfungen, wenn nur deren Abfrage scheiterte', async () => {
    const gh = github({ user: { login: 'kim' }, 'repos/org/demo/pulls': [entry(1), entry(2, 'open', 'c')] })
    const signals = { ci: 'passed', requested: false, changesRequested: false, unresolved: 0, partial: false } as const
    const known = [1, 2].map((number) => {
      const pr = item(repository, entry(number))
      return { ...pr, platform: { ...pr.platform!, signals } }
    })
    const read = await refreshPulls(gh, repository, known)
    expect('value' in read && read.value.items.map((pr) => pr.platform?.signals?.ci)).toEqual(['passed', undefined])
  })

  const limits = (core: number, graphql: number) => ({
    rate_limit: { resources: { core: { remaining: core }, graphql: { remaining: graphql } } }
  })
  it.each<[string, Answers]>([
    ['limited', limits(0, 10)],
    ['limited', limits(10, 0)],
    ['unavailable', limits(10, 10)],
    ['offline', { auth: true }],
    ['signed-out', {}]
  ])('nennt „%s“ als Grund', async (reason, answers) => {
    expect(await refreshPulls(github(answers), repository, [])).toEqual({ reason })
  })
})

describe('Texte aus Commits', () => {
  it('liest sie gebündelt und lässt fehlende Dateien aus', async () => {
    const gh = vi.fn<GitHubCall>(async (args) => {
      const names = args.filter((arg) => /^f\d+=/.test(arg)).map((arg) => arg.split('=') as [string, string])
      return {
        data: {
          repository: Object.fromEntries(names.map(([name, at]) => [name, at.endsWith('weg.md') ? null : { text: at }]))
        }
      }
    })
    const files = Array.from({ length: 25 }, (_, index) => ({
      commit: 'abc',
      path: index === 3 ? 'weg.md' : `${index}.md`
    }))
    const texts = await commitTexts(gh, repository, files)
    expect(gh).toHaveBeenCalledTimes(2)
    expect(texts).toHaveLength(25)
    expect([texts?.[0], texts?.[3], texts?.[24]]).toEqual(['abc:0.md', undefined, 'abc:24.md'])
  })
  it('liefert ohne Antwort gar nichts statt leerer Texte', async () => {
    expect(await commitTexts(async () => undefined, repository, [{ commit: 'a', path: 'b' }])).toBeUndefined()
  })
})
