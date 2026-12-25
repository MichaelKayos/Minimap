import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakeGit } from '@tests/fakes/git'
import { changeDependencies } from '@src/main/pull-requests/dependencies'
import { newRecord } from '@src/main/pull-requests/records'
import { validDependencies, type PrDependency } from '@src/shared/pr-dependencies'

const root = absolutePath('/test')
const git = fakeGit({ head: 'a'.repeat(40) })
const make = (branch: string, base: string) =>
  newRecord('pr-' + branch, { title: branch, branch, base, contextId: 'work', description: '', tickets: [] })
function stack() {
  const one = make('one', 'main')
  const two = make('two', 'one')
  const three = make('three', 'two')
  const items = [one, two, three]
  const update = (request: PrDependency) => changeDependencies(one, items, request, root, git)
  return { one, two, three, items, update }
}
describe('PR-Abhängigkeiten', () => {
  it('verweigert Selbstbezüge, Zyklen über drei Ebenen und unklare Branches', async () => {
    const { one, items, update } = stack()
    one.approval = 'ok'
    for (const base of ['one', 'three', '-unsafe']) expect(await update({ op: 'retarget', base })).toBe('invalid')
    expect(await update({ op: 'blockers', refs: ['pr-three'] })).toBe('invalid')
    items.push(make('dev', 'main'), { ...make('dev', 'other'), id: 'second' })
    expect(await update({ op: 'retarget', base: 'dev' })).toBe('invalid')
    expect(one.base).toBe('main')
    expect(one.approval).toBe('ok')
  })
  it('ändert die Basis nur bei lokalem Ziel und verwirft die Freigabe', async () => {
    const { two, items } = stack()
    two.approval = 'ok'
    const change = { op: 'retarget', base: 'main' } as const
    expect(await changeDependencies(two, items, change, root, fakeGit())).toBe('missing')
    expect(two.approval).toBe('ok')
    expect(await changeDependencies(two, items, change, root, git)).toBeUndefined()
    expect(two.base).toBe('main')
    expect(two.approval).toBeNull()
    expect(two.branch).toBe('two')
    two.platform = {
      kind: 'github',
      number: 1,
      author: 'test',
      repository: 'org/project',
      head: 'abc',
      labels: [],
      draft: true,
      url: 'https://github.com/org/project/pull/1'
    }
    expect(await changeDependencies(two, items, change, root, git)).toBe('unsupported')
    expect(validDependencies(two, items, { op: 'blockers', refs: ['#1'] })).toBe(false)
  })
  it('explizite Blocker lassen sich unabhängig vom Branch setzen und aufheben', async () => {
    const { one, update } = stack()
    expect(await update({ op: 'blockers', refs: ['#4', '#4', 'feature/04'] })).toBeUndefined()
    expect(one.blockers).toEqual(['#4', 'feature/04'])
    expect(await update({ op: 'blockers', refs: [] })).toBeUndefined()
    expect(one.blockers).toEqual([])
    expect(one.base).toBe('main')
  })
})
