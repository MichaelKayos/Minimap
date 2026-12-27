// sandbox-projekt/08: „Sandbox löschen …“ mit echten Ordnern in einem Temp-Ordner; Fenster und Sessions sind Attrappen.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WindowConnection } from '@src/main/ports/connection'
import { createSandboxOrphans, createSandboxRemoval } from '@src/main/sandbox'
import type { AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { agent, changed, deletionIn, snapshot, tempPlace } from './deletion.testutil'

let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => {
  ;({ root, clean } = await tempPlace())
})
afterEach(() => clean())

async function setup({ alone = true, orphan = false } = {}) {
  const target = deletionIn(root)
  const former = orphan ? await target.sandbox() : undefined
  const order: string[] = []
  const windows = { mayClose: true, closes: true, onClose: async () => {}, terminals: false }
  const finish = target.finishRemainders
  let tidied = !alone
  target.finishRemainders = async (options) => finish(options).finally(() => (tidied = true))
  const orphans = createSandboxOrphans({
    all: target.all,
    platform: pathPlatformFor(process.platform),
    markerOf: target.sandboxes.markerOf,
    changesOf: async () => changed(1),
    deletion: target,
    keeping: target.keeping,
    lock: { acquire: () => alone },
    changed: () => void order.push('liste'),
    log: target.log
  })
  const cleanup = orphans.start()
  let closedPage = false
  const asking = { id: 'fenster', isClosed: () => closedPage } as unknown as WindowConnection
  const removed = vi.fn()
  const use = vi.fn(target.use)
  const removal = createSandboxRemoval({
    all: target.all,
    workOf: target.workOf,
    deletion: { use },
    orphans,
    insideOf: async (path) => (folder) => folder.startsWith(path),
    hasDirectTerminals: () => windows.terminals,
    windows: {
      async mayClose() {
        order.push('gefragt')
        return windows.mayClose
      },
      async close() {
        order.push('zu')
        await windows.onClose()
        closedPage = windows.closes
        if (windows.closes) target.work.open = false
        return { closed: windows.closes, reopen: async () => void order.push('wieder auf') }
      }
    },
    removed,
    changed: (paths) => void order.push(`löscht ${paths.length}`),
    log: target.log,
    limits: { lookMs: 2_000, checkMs: 2_000, settleMs: 300, pollMs: 10 }
  })
  // Nach dem Aufräumen angelegt, wie eine Sandbox dieses Laufs.
  await vi.waitFor(() => expect(tidied).toBe(true))
  const path = former ?? (await target.sandbox())
  target.work.open = !orphan
  target.work.changes = async () => changed(3)
  order.length = 0
  return { ...target, removal, orphans, cleanup, windows, order, path, asking, removed, use }
}

describe('löschen', () => {
  it('fragt nach Ungespeichertem, schließt die Fenster und löscht dann samt Änderungen und Worktrees', async () => {
    const { removal, path, asking, order, removed } = await setup()
    expect(await removal.remove(path, asking)).toEqual({ deleted: true })
    expect(existsSync(path)).toBe(false)
    expect(existsSync(`${path}.worktrees`)).toBe(false)
    expect(order).toEqual(['gefragt', 'löscht 1', 'zu', 'liste', 'löscht 0'])
    expect(removed).toHaveBeenCalledOnce()
    expect(removal.removing()).toEqual([])
  })

  it('stoppt die eigene Session erst nach dem Schließen', async () => {
    const target = await setup()
    const own = agent(target.path)
    target.work.agents = [own]
    target.work.started.add(own.attachId)
    target.windows.onClose = async () => expect(target.work.stopped).toEqual([])
    expect(await target.removal.work(target.path)).toEqual({ sessions: 1, terminals: 0 })
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ deleted: true })
    expect(target.work.stopped).toEqual([own.sessionId])
  })

  it('wartet auf das Ende eines direkten Terminals, das mit dem Fenster zuging', async () => {
    const target = await setup()
    target.windows.terminals = true
    target.windows.onClose = async () => {
      target.work.agents = [agent(target.path)]
      setTimeout(() => (target.work.agents = []), 50)
    }
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ deleted: true })
  })

  it('sieht ohne direktes Terminal nur einmal nach, ehe die Fenster zugehen', async () => {
    const target = await setup()
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ deleted: true })
    expect(target.use).toHaveBeenCalledOnce()
  })

  it('ein zweiter Aufruf bekommt dasselbe Ergebnis, und ein Öffnen wartet, bis sie weg ist', async () => {
    const target = await setup()
    let there: Promise<boolean> | undefined
    target.windows.onClose = async () => {
      expect(target.removal.removing()).toEqual([target.path])
      there = target.orphans.claim(target.path).then(() => existsSync(target.path))
    }
    const both = [1, 2].map(() => target.removal.remove(target.path, target.asking))
    expect(await Promise.all(both)).toEqual([{ deleted: true }, { deleted: true }])
    expect(target.order.filter((one) => one === 'zu')).toHaveLength(1)
    expect(await there).toBe(false)
  })
})

describe('eine verwaiste', () => {
  it('geht sofort: kein Fenster wird gefragt oder geschlossen, und die Startseite sieht, dass sie geht', async () => {
    const target = await setup({ orphan: true })
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ deleted: true })
    expect(target.order).toEqual(['löscht 1', 'liste', 'löscht 0'])
    expect(existsSync(target.path)).toBe(false)
  })

  it('bleibt bei Fremdem und steht danach wieder in der Liste', async () => {
    const target = await setup({ orphan: true })
    target.work.agents = [agent(target.path)]
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'foreign-writer' })
    expect(target.orphans.find(target.path)).toBe(target.path)
    expect(target.removal.removing()).toEqual([])
  })
})

describe('bleibt', () => {
  it.each(['fremde Session', 'Liste nicht lesbar', 'andere Instanz'])(
    'bei Fremdem geschieht nichts, das Fenster bleibt offen: %s',
    async (why) => {
      const target = await setup({ alone: why !== 'andere Instanz' })
      if (why === 'fremde Session') target.work.agents = [agent(target.path)]
      if (why === 'Liste nicht lesbar') target.work.unreadable = true
      const before = await snapshot(root)
      expect(await target.removal.work(target.path)).toEqual({ reason: 'foreign-writer' })
      expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'foreign-writer' })
      expect(target.order).toEqual([])
      expect(target.work.stopped).toEqual([])
      expect(await snapshot(root)).toEqual(before)
    }
  )

  it('beginnt nach der Rückfrage eine fremde Session, sieht das Löschen sie', async () => {
    const target = await setup()
    expect(await target.removal.work(target.path)).toEqual({ sessions: 0, terminals: 0 })
    target.work.agents = [agent(target.path)]
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'foreign-writer' })
    expect(target.order).toEqual([])
    expect(existsSync(target.path)).toBe(true)
  })

  it('will der Nutzer Ungespeichertes behalten, geschieht nichts', async () => {
    const target = await setup()
    target.windows.mayClose = false
    const before = await snapshot(root)
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ cancelled: true })
    expect(target.order).toEqual(['gefragt'])
    expect(await snapshot(root)).toEqual(before)
  })

  it('hält ein Programm den Ordner, geht das Fenster wieder auf und bekommt den Grund genau einmal', async () => {
    const target = await setup()
    target.work.ends = false
    target.windows.onClose = async () => {
      const own = agent(target.path)
      target.work.agents = [own]
      target.work.started.add(own.attachId)
    }
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'busy' })
    expect(target.order).toEqual(['gefragt', 'löscht 1', 'zu', 'löscht 0', 'wieder auf'])
    expect(existsSync(join(target.path, 'inhalt.txt'))).toBe(true)
    expect(target.removed).not.toHaveBeenCalled()
    expect(target.removal.takeRefusal(target.path)).toBe('busy')
    expect(target.removal.takeRefusal(target.path)).toBeNull()
  })

  it('kommt nach dem Schließen Fremdes dazu, geht das Fenster ebenso wieder auf', async () => {
    const target = await setup()
    target.windows.onClose = async () => void (target.work.agents = [agent(target.path)])
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'foreign-writer' })
    expect(target.order.at(-1)).toBe('wieder auf')
    expect(target.work.stopped).toEqual([])
    expect(existsSync(target.path)).toBe(true)
  })

  it('schließt sich ein Fenster nicht, bleibt alles, und den Grund bekommt nur, wer fragte', async () => {
    const target = await setup()
    target.windows.closes = false
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'running' })
    expect(target.removal.takeRefusal(target.path)).toBeNull()
    expect(existsSync(target.path)).toBe(true)
  })

  it('nimmt keinen Ordner, der keine Sandbox des Profils ist', async () => {
    const target = await setup()
    const other = join(root, 'projekt') as AbsolutePath
    expect(await target.removal.remove(other, target.asking)).toEqual({ reason: 'not-sandbox' })
    expect(target.order).toEqual([])
  })

  it('scheitert das Schließen mit einer Ausnahme, ist das ein Grund und steht im Protokoll', async () => {
    const target = await setup()
    target.windows.onClose = () => Promise.reject(new Error('kaputt'))
    expect(await target.removal.remove(target.path, target.asking)).toEqual({ reason: 'failed' })
    expect(target.log.error).toHaveBeenCalledWith('sandbox.remove', expect.any(Error))
    expect(target.removal.removing()).toEqual([])
    expect(existsSync(target.path)).toBe(true)
  })
})

it('endet die App währenddessen, wartet sie auf das begonnene Löschen', async () => {
  const target = await setup()
  let ended: Promise<void> | void = undefined
  target.windows.onClose = async () => void (ended = target.cleanup.shutdown())
  const result = target.removal.remove(target.path, target.asking)
  await vi.waitFor(() => expect(ended).toBeDefined())
  await ended
  // Vor dem Umbenennen abgebrochen: Alles liegt noch da.
  expect(await result).toEqual({ reason: expect.any(String) })
  expect(existsSync(join(target.path, 'inhalt.txt'))).toBe(true)
})
