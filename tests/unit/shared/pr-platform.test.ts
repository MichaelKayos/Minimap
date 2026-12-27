import { expect, it } from 'vitest'
import { githubOf, prReference, samePullRequest, type PrPlatform } from '@src/shared/pr-platform'
import { validDependencies } from '@src/shared/pr-dependencies'

const github: PrPlatform = {
  kind: 'github',
  number: 12,
  url: 'https://github.com/x/y/pull/12',
  draft: false,
  head: 'a',
  labels: [],
  author: 'Kim',
  repository: 'x/y'
}
const azure: PrPlatform = { ...github, kind: 'azure-devops', repository: 'org/projekt/repo' }

it('schreibt die Nummer in der Form der Plattform', () => {
  expect(prReference(github)).toBe('#12')
  expect(prReference(azure)).toBe('!12')
})
it('hält einen PR einer anderen Plattform nicht für einen von GitHub', () => {
  expect(githubOf({ platform: github })).toBe(github)
  expect(githubOf({ platform: azure })).toBeUndefined()
  expect(githubOf({ platform: null })).toBeUndefined()
})
it('findet Blocker nur unter der Form ihrer Plattform', () => {
  const one = { id: 'one', base: null, branch: 'one', blockers: ['!12'], platform: null }
  const two = { id: 'two', base: null, branch: 'two', blockers: ['one'], platform: azure }
  expect(validDependencies(two, [one, two], { op: 'blockers', refs: ['one'] })).toBe(false)
  expect(validDependencies(two, [{ ...one, blockers: ['#12'] }, two], { op: 'blockers', refs: ['one'] })).toBe(true)
})
it('erkennt denselben PR an Nummer und Repository, ohne auf die Schreibweise zu achten', () => {
  expect(samePullRequest(github, { repository: 'X/Y', number: 12 })).toBe(true)
  expect(samePullRequest(github, { repository: 'x/y', number: 13 })).toBe(false)
  expect(samePullRequest(github, { repository: 'x/z', number: 12 })).toBe(false)
})
