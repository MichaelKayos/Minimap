import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, nextTick } from 'vue'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { ticket } from '@tests/unit/builders'
import { git } from '@src/shared/contract/git'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import { useFileAcceptance } from '@src/renderer/src/composables/use-file-acceptance'
import type { WorktreeDetails } from '@src/shared/git/worktree-details'
import type { FileReview } from '@src/shared/git/file-review'

const stamp = 'a'.repeat(64)
const details = {
  ok: true,
  files: [{ path: 'one', change: 'modified', from: null, added: 1, deleted: 1 }],
  uncommitted: []
} as unknown as WorktreeDetails

let api: FakeApi
let saves: FileReview[]
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
  vi.stubGlobal('window', new EventTarget())
  saves = []
  api.answer(git.reviewDiff, () => ({ ...diffLinesOf('@@ -1 +1 @@\n-x\n+y\n'), stamp }))
  api.answer(git.saveFileReview, ({ state }) => {
    saves.push(state)
    return true
  })
})
afterEach(() => vi.unstubAllGlobals())

async function setup() {
  const scope = effectScope()
  const acceptance = scope.run(() =>
    useFileAcceptance(
      () => ticket(),
      () => '/wt',
      () => details
    )
  )!
  await vi.waitFor(() => expect(acceptance.ready || acceptance.unavailable).toBe(true))
  return { acceptance, stop: () => scope.stop() }
}
const file = {
  path: 'one',
  source: 'committed' as const,
  change: 'modified' as const,
  from: null,
  added: 1,
  deleted: 1
}
const position = { ...file, stamp, scroll: 0, fileMode: false, query: '', filter: 'all', group: 'file' } as const

describe('useFileAcceptance: gespeicherte Abnahmen', () => {
  it('liest gespeicherte Abnahmen und merkt neue', async () => {
    api.answer(git.fileReview, () => ({ accepted: [{ path: 'one', source: 'committed', stamp }], position: null }))
    const { acceptance, stop } = await setup()
    expect(acceptance.ready).toBe(true)
    expect(acceptance.status(file)).toBe('accepted')
    acceptance.toggle(file)
    expect(saves.at(-1)?.accepted).toEqual([])
    stop()
  })

  it('schreibt nach einem Lesefehler keine leere Liste über die gespeicherten Abnahmen', async () => {
    api.answer(git.fileReview, () => ({ reason: 'unavailable' }))
    const { acceptance, stop } = await setup()
    expect(acceptance.unavailable).toBe(true)
    expect(acceptance.status(file)).toBe('open')
    acceptance.remember(position)
    acceptance.toggle(file)
    await nextTick()
    expect(saves).toEqual([])
    stop()
  })

  it('behandelt eine abgebrochene Leseanfrage wie einen Lesefehler', async () => {
    api.answer(git.fileReview, () => {
      throw new Error('weg')
    })
    const { acceptance, stop } = await setup()
    expect(acceptance.unavailable).toBe(true)
    acceptance.remember(position)
    expect(saves).toEqual([])
    stop()
  })
})
