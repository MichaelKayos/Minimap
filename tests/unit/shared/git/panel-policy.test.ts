import { it, expect } from 'vitest'
import { branchManager } from '@src/shared/git/branch-manager'
import { pushPlan } from '@src/shared/git/panel-policy'

const facts = { branch: 'main', remote: 'origin', upstream: 'origin', tracked: 'stable' }
it('D31 übernimmt nur Einzelziele des aktiven Branches und keine impliziten Löschungen', () => {
  expect(pushPlan(facts, 'current', [])).toEqual({ remote: 'origin', target: 'main' })
  expect(pushPlan(facts, 'upstream', [])).toEqual({ remote: 'origin', target: 'stable' })
  expect(pushPlan(facts, 'nothing', [])?.choices).toEqual(['main', 'stable'])
  expect(pushPlan(facts, 'simple', [])?.choices).toEqual(['main', 'stable'])
  expect(pushPlan(facts, 'simple', [':refs/heads/side', 'refs/heads/*:refs/heads/fork/*'])).toEqual({
    remote: 'origin',
    target: 'fork/main'
  })
  expect(pushPlan(facts, 'current', [':refs/heads/side'])).toBeUndefined()
  const same = { ...facts, tracked: 'main' }
  expect(pushPlan(same, 'simple', [':refs/heads/side'])).toEqual({ remote: 'origin', target: 'main' })
  expect(pushPlan(same, 'nothing', [':refs/heads/side'])?.choices).toEqual(['main'])
  expect(pushPlan(same, 'simple', [':refs/heads/main'])).toBeUndefined()
  expect(pushPlan(facts, 'unknown', [])).toBeUndefined()
  expect(pushPlan({ ...facts, remote: 'fork' }, 'simple', [])?.target).toBe('main')
})
it.each([
  'https://user:token@github.com/org/demo',
  'git@github.com.evil:org/demo',
  'https://github.com/owner/../other',
  'ssh://git@github.com/a/b?auth=secret',
  'https://unknown.example/org/demo',
  'https://github.com/org/%2f'
])('D34 lehnt %s ab', (address) => expect(branchManager(address)).toBeUndefined())
it.each([
  ['git@github.com:org/demo.git', 'https://github.com/org/demo/branches'],
  ['ssh://git@gitlab.com/a/b/c.git', 'https://gitlab.com/a/b/c/-/branches'],
  ['https://bitbucket.org/org/project', 'https://bitbucket.org/org/project/branches']
])('D34 leitet die Verwaltung für %s ab', (address, url) => expect(branchManager(address)?.url).toBe(url))
