import { expect, it, vi } from 'vitest'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { fromPlatform } from '@src/shared/pull-requests'

const sha = 'a'.repeat(40)

it.each([
  ['https://github.com/org/example.git', 'org/example'],
  ['git@github.com:org/example.git', 'org/example'],
  ['ssh://git@github.com/org/example', 'org/example'],
  ['https://dev.azure.com/org/projekt/_git/example', undefined],
  ['https://github.com.example.org/org/example', undefined],
  ['https://github.com/org/example/mehr', undefined],
  ['https://name@github.com/org/example', undefined]
])('erkennt das Repository aus %s', (url, repository) => {
  expect(createGitHubClient(async () => undefined).repositoryOf(url)).toBe(repository)
})
it('liest das Konto beim Dienst', async () => {
  const client = createGitHubClient(async () => ({ login: 'Kim' }))
  expect(await client.account()).toEqual({ value: { login: 'Kim' } })
})
it('kodiert den Branch in der Adresse seiner Spitze', async () => {
  const gh = vi.fn(async (): Promise<unknown> => ({ object: { sha } }))
  const pr = {
    ...fromPlatform([]),
    id: 'eins',
    title: 'Eins',
    description: '',
    assignees: [],
    merged: false,
    closed: false
  }
  const local = { ...pr, branch: 'feature/a b', base: 'main', platform: null, local: true }
  const action = { kind: 'publish' as const, id: 'eins', head: 'anders', base: sha, login: 'Kim' }
  expect(await createGitHubClient(gh).publish('org/example', local, action)).toEqual({ reason: 'stale' })
  expect(gh).toHaveBeenCalledWith(expect.arrayContaining(['repos/org/example/git/ref/heads/feature/a%20b']))
})
it('nennt ohne Antwort kein Konto', async () => {
  const client = createGitHubClient(async () => undefined)
  expect(await client.account()).toEqual({ reason: 'forbidden' })
})

it('reicht den Abbruch bis an gh weiter und beginnt danach keinen Aufruf mehr', async () => {
  const stop = new AbortController()
  const gh = vi.fn(async (_args: string[], signal?: AbortSignal): Promise<unknown> => {
    expect(signal).toBe(stop.signal)
    stop.abort()
    return { login: 'Kim' }
  })
  expect(await createGitHubClient(gh).list('org/example', stop.signal)).toEqual({ reason: 'offline' })
  expect(gh).toHaveBeenCalledOnce()
})
