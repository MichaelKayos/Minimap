// ADR 0048: native Sessions einer Sandbox beenden und vergessen; die anderer Ordner bleiben.
import { describe, expect, it, vi } from 'vitest'
import { nativeFolderWork } from '@src/main/sessions/native-folder-work'
import type { NativeEntry } from '@src/main/ports/native-history'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

function item(folder: string, phase: 'free' | 'active' | 'ended' = 'free', stuck = false) {
  const state = { phase }
  return {
    entry: { environment: absolutePath(folder), cwd: absolutePath(folder), folder: 'alt' } as NativeEntry,
    snapshot: state,
    running: () => state.phase === 'active',
    stop: vi.fn(async () => void (state.phase === 'active' && !stuck && (state.phase = 'free'))),
    close: vi.fn(async () => {
      if (state.phase === 'active') return { reason: 'busy' as const }
      state.phase = 'ended'
      return { value: true as const }
    }),
    dispose: vi.fn()
  }
}

const draft = (folder: string, text: string) => {
  const one = item(folder, 'ended')
  const entry: NativeEntry = { ...one.entry, draft: { revision: 'r', text, quote: '', items: [], references: [] } }
  return { ...one, entry }
}

function work(
  items: Record<string, ReturnType<typeof item>>,
  saved: { value: true } | { reason: 'storage' } = { value: true }
) {
  const all = new Map<SessionId, ReturnType<typeof item>>(Object.entries(items).map(([id, one]) => [sid(id), one]))
  const save = vi.fn(() => saved)
  const changed = vi.fn()
  const renewal = {
    list: async (root: string) => ({ value: [{ key: `neu ${root}`, path: absolutePath(root), busy: false }] }),
    restore: (entry: ReturnType<typeof item>['entry']) => ({ ...item('/x', 'ended'), entry })
  }
  return {
    all,
    save,
    changed,
    ...nativeFolderWork(
      () => ({ value: all }),
      { saveAll: save, remove: save },
      changed,
      renewal,
      () => false
    )
  }
}
const inBox = (folder: string) => folder === '/box' || folder.startsWith('/box/')

describe('Native Sessions eines Ordners', () => {
  it('beendet laufende und freie darin und rührt andere nicht an', async () => {
    const [running, free, other] = [item('/box', 'active'), item('/box/tief'), item('/boxen', 'active')]
    const native = work({ running, free, other })
    expect(native.isOpen(inBox)).toBe(true)
    expect(await native.end(inBox)).toBe(true)
    expect(native.isOpen(inBox)).toBe(false)
    expect(other.stop).not.toHaveBeenCalled()
    expect(native.save).not.toHaveBeenCalled()
  })

  it('meldet nur laufende Sessions und unterscheidet den bestätigten Stopp vom Fehlschlag', async () => {
    const native = work({
      done: item('/box', 'active'),
      stuck: item('/box', 'active', true),
      idle: item('/box'),
      other: item('/other', 'active')
    })
    const outcome = vi.fn()
    expect(await native.end(inBox, () => true, outcome)).toBe(false)
    expect(outcome).toHaveBeenCalledTimes(2)
    expect(outcome).toHaveBeenCalledWith(sid('done'), 'stopped')
    expect(outcome).toHaveBeenCalledWith(sid('stuck'), 'failed')
  })

  it('zählt nach Widerruf den ersten Stopp und beginnt keinen weiteren', async () => {
    const first = item('/box', 'active')
    const second = item('/box', 'active')
    let valid = true
    first.stop.mockImplementationOnce(async () => {
      valid = false
      first.snapshot.phase = 'free'
    })
    const outcome = vi.fn()
    expect(await work({ first, second }).end(inBox, () => valid, outcome)).toBe(false)
    expect(outcome).toHaveBeenCalledExactlyOnceWith(sid('first'), 'stopped')
    expect(first.close).not.toHaveBeenCalled()
    expect(second.stop).not.toHaveBeenCalled()
    expect(second.close).not.toHaveBeenCalled()
  })

  it('schließt mit closeIdle nur freie darin und zählt laufende', async () => {
    const [running, free, other] = [item('/box', 'active'), item('/box/tief'), item('/boxen')]
    const native = work({ running, free, other })
    expect(native.runningIn(inBox)).toBe(1)
    await native.closeIdle(inBox)
    expect([running, free, other].map(({ snapshot }) => snapshot.phase)).toEqual(['active', 'ended', 'free'])
    expect(running.stop).not.toHaveBeenCalled()
  })

  it('zählt Entwürfe mit Inhalt darin, leere und die anderer Ordner nicht (ADR 0048, Entscheidung 9)', () => {
    const items = { a: draft('/box', 'Idee'), b: draft('/box/tief', ' '), c: draft('/boxen', 'x'), d: item('/box') }
    expect(work(items).draftsIn(inBox)).toBe(1)
    const broken = nativeFolderWork(
      () => ({ reason: 'corrupt' }),
      { saveAll: vi.fn(), remove: vi.fn() },
      vi.fn(),
      { list: vi.fn(), restore: vi.fn() },
      () => false
    )
    expect(broken.draftsIn(inBox)).toEqual({ reason: 'unreadable' })
    // Ein beschädigter Chat darin kann einen Entwurf haben: Nicht lesbar ist nicht keiner (remote-control/382).
    const damaged = nativeFolderWork(
      () => ({ value: new Map() }),
      { saveAll: vi.fn(), remove: vi.fn() },
      vi.fn(),
      { list: vi.fn(), restore: vi.fn() },
      (inside) => inside('/box/tief')
    )
    expect(damaged.draftsIn(inBox)).toEqual({ reason: 'unreadable' })
    expect(damaged.draftsIn((folder) => folder === '/boxen')).toBe(0)
  })

  it('meldet eine Session, die nicht aufhört', async () => {
    expect(await work({ stuck: item('/box', 'active', true) }).end(inBox)).toBe(false)
  })

  it('vergisst sie mit einem Speichern; scheitert es, bleiben alle', () => {
    const items = () => ({ a: item('/box', 'ended'), b: item('/box', 'ended'), c: item('/boxen') })
    const native = work(items())
    expect(native.forget(inBox)).toEqual({ value: true })
    expect([...native.all.keys()]).toEqual([sid('c')])
    expect(native.save).toHaveBeenCalledTimes(1)
    const failing = work(items(), { reason: 'storage' })
    expect(failing.forget(inBox)).toEqual({ reason: 'storage' })
    expect(failing.all.size).toBe(3)
  })

  describe('beim Behalten', () => {
    const moved = (folder: string) => (inBox(folder) ? absolutePath(folder.replace('/box', '/neu')) : undefined)

    it('nimmt sie mit Entwurf mit in den neuen Ordner und vergisst nur die anderen', async () => {
      const [written, empty] = [draft('/box', 'Idee'), draft('/box', '')]
      const native = work({ written, empty, other: draft('/boxen', 'x') })
      expect(await native.moveDrafts(inBox, moved)).toEqual({ value: true })
      expect(native.forget(inBox, { keepDrafts: true })).toEqual({ value: true })
      expect([...native.all.keys()]).toEqual([sid('written'), sid('other')])
      expect(native.all.get(sid('written'))?.entry).toEqual({
        ...written.entry,
        environment: '/neu',
        cwd: '/neu',
        folder: 'neu /neu'
      })
      expect(written.dispose).toHaveBeenCalledTimes(1)
      expect(native.changed).toHaveBeenCalledWith('/neu')
    })

    it('lässt sie beim alten Ordner, wenn das Speichern scheitert', async () => {
      const written = draft('/box', 'Idee')
      const native = work({ written }, { reason: 'storage' })
      expect(await native.moveDrafts(inBox, moved)).toEqual({ reason: 'storage' })
      expect(native.all.get(sid('written'))).toBe(written)
      expect(written.dispose).not.toHaveBeenCalled()
      expect(native.forget(inBox, { keepDrafts: true })).toEqual({ value: true })
      expect(native.all.size).toBe(1)
    })
  })
})

it('ein Verbindungsverlust genügt nicht zum Löschen der Sandbox', async () => {
  const lost = { ...item('/box', 'ended'), unconfirmed: () => true }
  const folder = work({ lost })
  expect(await folder.end(inBox)).toBe(false)
  expect(folder.isOpen(inBox)).toBe(true)
})
