// sandbox-projekt/12: Die Rückfrage steht sofort da, die Antworten füllen sie. Eine abgebrochene Frage bekommt keine mehr.
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'
import type { SandboxChangesReply } from '@src/shared/sandbox/changes'
import type { SandboxWorkReply } from '@src/shared/sandbox/removal'
import { useSandboxRemoval } from '@src/renderer/src/composables/use-sandbox-removal'

const a = { path: '/sandboxes/a', name: 'Sandbox a' }
const b = { path: '/sandboxes/b', name: 'Sandbox b' }
const changes = { commits: 0, stashes: 0, files: 2, drafts: 0, worktrees: 0, total: 2 }
const work = { sessions: 1, terminals: 0 }

interface Open<T> {
  resolve(answer: T): void
  reject(error: Error): void
}

/** Je Pfad eine offene Antwort, die der Test gibt. */
function removal() {
  const changesOf = new Map<string, Open<SandboxChangesReply>>()
  const workOf = new Map<string, Open<SandboxWorkReply>>()
  const wait = <T>(answers: Map<string, Open<T>>, path: string): Promise<T> =>
    new Promise((resolve, reject) => answers.set(path, { resolve, reject }))
  const sandbox = { changes: (path: string) => wait(changesOf, path), work: (path: string) => wait(workOf, path) }
  useFakeApi(createFakeApi({ sandbox }))
  return { ...useSandboxRemoval(), changesOf, workOf }
}

beforeEach(() => setActivePinia(createPinia()))

it('fragt sofort und füllt sich in jeder Reihenfolge', async () => {
  for (const first of ['changes', 'work'] as const) {
    const { ask, question, cancel, changesOf, workOf } = removal()
    void ask(a)
    expect(question.value).toEqual({ ...a, seen: {} })
    await flushPromises()
    const answer = {
      changes: () => changesOf.get(a.path)!.resolve(changes),
      work: () => workOf.get(a.path)!.resolve(work)
    }
    answer[first]()
    await flushPromises()
    expect(question.value?.seen).toEqual(first === 'changes' ? { changes } : { work })
    answer[first === 'changes' ? 'work' : 'changes']()
    await flushPromises()
    expect(question.value?.seen).toEqual({ changes, work })
    cancel()
  }
})

it('nimmt nach dem Abbrechen keine Antwort mehr an, auch nicht für die nächste Frage', async () => {
  const { ask, question, cancel, changesOf, workOf } = removal()
  const first = ask(a)
  await flushPromises()
  cancel()
  const second = ask(b)
  await flushPromises()
  changesOf.get(a.path)!.resolve(changes)
  workOf.get(a.path)!.resolve({ reason: 'foreign-writer' })
  expect(await first).toBeUndefined()
  expect(question.value).toEqual({ ...b, seen: {} })
  workOf.get(b.path)!.resolve(work)
  expect(await second).toBeUndefined()
  expect(question.value).toEqual({ ...b, seen: { work } })
})

it('fragt nach derselben Sandbox neu, statt die Antwort der abgebrochenen Frage zu nehmen', async () => {
  const { ask, question, cancel, workOf } = removal()
  void ask(a)
  await flushPromises()
  const old = workOf.get(a.path)!
  cancel()
  void ask(a)
  await flushPromises()
  old.resolve(work)
  await flushPromises()
  expect(question.value).toEqual({ ...a, seen: {} })
})

it('schließt sich bei Fremdem mit dem Grund, auch bevor die Änderungen da sind', async () => {
  const { ask, question, workOf } = removal()
  const asked = ask(a)
  await flushPromises()
  workOf.get(a.path)!.resolve({ reason: 'foreign-writer' })
  expect(await asked).toEqual({ action: 'removeFailed', reason: 'foreign-writer' })
  expect(question.value).toBeUndefined()
})

it('nennt unbekannt, was sich nicht lesen ließ', async () => {
  const { ask, question, changesOf, workOf } = removal()
  void ask(a)
  await flushPromises()
  changesOf.get(a.path)!.reject(new Error('nein'))
  workOf.get(a.path)!.reject(new Error('nein'))
  await flushPromises()
  expect(question.value?.seen).toEqual({ changes: { reason: 'unknown' }, work: { reason: 'unknown' } })
})
