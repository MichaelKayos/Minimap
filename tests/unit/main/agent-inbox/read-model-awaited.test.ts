/** Eine geschriebene Nachricht, deren Ereignis der Wächter verpasst: Das Lesemodell sucht sie selbst (remote-control/504). */
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInboxReadModel } from '@src/main/agent-inbox'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath(join(tmpdir(), 'inbox-gesucht'))
const chat = 'ce5e6404-bd3a-49fd-ae35-140fc9919d6c'
const sent = '93ea6465-8ee8-498d-a40b-826fcd958a01'
const MAIN = 'ref: refs/heads/main'
const base = {
  [entryPath('.minimap', 'chats', chat, 'thread.md')]: `---
schema_version: 1
id: ${chat}
title: Chat
created_at: 2026-12-11T10:00:00Z
created_by: human:owner
participants: [human:owner, agent:reviewer]
---
`
}
const message = `---
schema_version: 1
id: ${sent}
thread_id: ${chat}
from: human:owner
to: [agent:reviewer]
kind: question
created_at: 2026-12-11T10:01:00Z
correlation_id: ${sent}
expects_response: true
---
Und jetzt?
`

describe('Inbox-Leser: eine geschriebene Nachricht, die der Wächter verpasst', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  function silent() {
    let files = memoryFiles(base)
    let lists = 0
    const hooks: { list?: (() => Promise<void>) | undefined; branches?: (string | undefined)[] } = {}
    const model = createInboxReadModel({
      files: {
        kind: (...args) => files.kind(...args),
        readText: (...args) => files.readText(...args),
        checkReference: (...args) => files.checkReference(...args),
        async list(...args) {
          lists++
          const found = await files.list(...args)
          await hooks.list?.()
          return found
        }
      },
      watcher: {
        watch(_root, _rule, on) {
          on({ kind: 'ready' })
          return { close() {} }
        }
      },
      branchOf: async () => (hooks.branches?.length ? hooks.branches.shift() : MAIN),
      log: { error: vi.fn() }
    })
    const listener = vi.fn()
    const inbox = model.subscribe(root, listener, () => true)
    const ids = () => model.current(root)?.threads.flatMap(({ messages }) => messages.map(({ id }) => id))
    return {
      ...{ model, inbox, hooks, ids },
      fresh: () =>
        model
          .current(root)
          ?.threads.flatMap(({ messages }) => messages.filter(({ isNew }) => isNew).map(({ id }) => id)),
      lists: () => lists,
      write: () =>
        void (files = memoryFiles({ ...base, [entryPath('.minimap', 'chats', chat, sent + '.md')]: message }))
    }
  }

  it('liest sie, obwohl ihr Chat nicht als geändert gemeldet ist', async () => {
    const { model, inbox, ids, write } = silent()
    await inbox.read()
    write()
    await inbox.read()
    expect(ids()).toEqual([])
    await inbox.read(sent)
    expect(ids()).toEqual([sent])
    model.dispose()
  })

  it('auch wenn gerade ein Lesen läuft, das vor ihr begann', async () => {
    const { model, inbox, hooks, ids, write } = silent()
    await inbox.read()
    let go = (): void => undefined
    const held = new Promise<void>((resolve) => (go = resolve))
    hooks.list = () => held
    const before = inbox.read()
    await vi.advanceTimersByTimeAsync(0)
    write()
    const after = inbox.read(sent)
    hooks.list = undefined
    go()
    await Promise.all([before, after])
    expect(ids()).toEqual([sent])
    model.dispose()
  })

  it('auch wenn das Lesen eine Weile scheitert, ohne dass noch jemand fragt', async () => {
    const { model, inbox, hooks, ids, write } = silent()
    await inbox.read()
    write()
    hooks.list = async () => {
      throw new Error('gesperrt')
    }
    await inbox.read(sent)
    expect(ids()).toEqual([])
    hooks.list = undefined
    await vi.advanceTimersByTimeAsync(1_100)
    expect(ids()).toEqual([sent])
    model.dispose()
  })

  it('auch wenn Git den Ordner gerade dann kurz sperrt: Sie bleibt neu und damit zuzustellen', async () => {
    const { model, inbox, hooks, fresh, write } = silent()
    await inbox.read()
    write()
    // Je Lesen zweimal gefragt, davor und danach: Die Sperre kommt währenddessen und geht beim nächsten wieder.
    hooks.branches = [MAIN, undefined, undefined, MAIN]
    await inbox.read(sent)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(model.current(root)?.checkout).toBe(MAIN)
    expect(fresh()).toEqual([sent])
    model.dispose()
  })

  it('auch wenn die Sperre schon kam, bevor jemand die Nachricht meldete, und auch nach der nächsten', async () => {
    const { model, inbox, hooks, fresh, write } = silent()
    await inbox.read()
    write()
    hooks.branches = [MAIN, undefined]
    await inbox.read()
    expect(fresh()).toEqual([])
    await inbox.read(sent)
    expect(fresh()).toEqual([sent])
    hooks.branches = [MAIN, undefined]
    await inbox.read()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fresh()).toEqual([sent])
    model.dispose()
  })

  it('gibt nach zehn Versuchen auf, und ein geschlossener Leser sucht nicht weiter', async () => {
    const { model, inbox, lists } = silent()
    await inbox.read(sent)
    await vi.advanceTimersByTimeAsync(300_000)
    const searched = lists()
    await vi.advanceTimersByTimeAsync(600_000)
    expect(lists()).toBe(searched)
    const closing = inbox.read(sent)
    inbox.dispose()
    await closing
    const closed = lists()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(lists()).toBe(closed)
    model.dispose()
  })
})
