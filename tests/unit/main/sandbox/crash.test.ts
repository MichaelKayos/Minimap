// sandbox-projekt/10: Die App endet mitten im Löschen, der nächste Start findet, was dann daliegt. Echte Ordner.
import { chmod, mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { UpdateChange, UpdateResult } from '@src/main/ports/environment-files'
import type { SandboxFolders } from '@src/main/ports/sandbox-folders'
import type { AbsolutePath, EntryPath } from '@src/shared/brands'
import { parseSandboxMarker } from '@src/shared/sandbox/marker'
import { FAKE_COMMIT } from '@tests/fakes/sandbox-git'
import { changed, deletionIn, marked, never, NOW, tempPlace } from './deletion.testutil'

// Echte Ordner: unter Last dauert ein Fall länger als die Vorgabe von 5 s.
vi.setConfig({ testTimeout: 20_000 })

let temp: string
let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => {
  ;({ temp, root, clean } = await tempPlace())
})
afterEach(() => clean())

const box = (...parts: string[]) => join(root, ...parts)
const markerFile = (folder: string) => join(folder, '.minimap', 'sandbox.json')
const markerOf = async (folder: string) => parseSandboxMarker(await readFile(markerFile(folder), 'utf8'))
const real = sandboxFolders(undefined, async () => {})
const [aside, own] = ['.loeschen-abc23a', 'sandbox-abc23a']
const both = (name: string) => [name, `${name}.worktrees`]

/** Hier endet die App: Der Schritt kehrt nie zurück, und nichts danach geschieht. */
function crash() {
  let reach!: () => void
  const reached = new Promise<void>((resolve) => (reach = resolve))
  return { reached, here: () => (reach(), new Promise<never>(() => {})) }
}

/** Ein Lauf, der an einem Schritt mit den Ordnern endet. */
const endingAt = (step: (from: string, to: string) => boolean, end: () => Promise<never>): Partial<SandboxFolders> => ({
  move: (folder, parent, name, signal) =>
    step(basename(folder), name) ? end() : real.move(folder, parent, name, signal)
})

/** Der nächste Start; `total` Änderungen findet er am beiseitegelegten Ordner. */
function nextStart(total: number, folders: Partial<SandboxFolders> = {}) {
  const target = deletionIn(root, { folders })
  const count = vi.fn(async () => changed(total))
  target.work.changes = count
  return { ...target, count, tidy: () => target.finishRemainders({ signal: never() }) }
}

/** Ein stilles Löschen, das zwischen dem Umbenennen und dem letzten Zählen endet. */
async function crashBeforeCount(path?: AbsolutePath) {
  const target = deletionIn(root)
  const sandbox = path ?? (await target.sandbox())
  const { reached, here } = crash()
  target.work.changes = async (_path, beside) => (beside ? here() : changed(0))
  void target.removeUnchanged(sandbox, never())
  await reached
  return sandbox
}

describe('ohne Zustimmung, vor dem letzten Zählen', () => {
  it('kommt mit dem, was noch gespeichert wurde, an ihren Platz zurück', async () => {
    const path = await crashBeforeCount()
    expect((await readdir(root)).sort()).toEqual(both(aside))
    await writeFile(box(aside, 'neu.txt'), 'n')
    const next = nextStart(1)
    expect(await next.tidy()).toMatchObject({ finished: [], remaining: [], restored: [{ path }] })
    expect(next.count).toHaveBeenCalledExactlyOnceWith(path, { path: box(aside), firstCommit: FAKE_COMMIT })
    expect((await readdir(root)).sort()).toEqual(both(own))
    expect(await readFile(join(path, 'neu.txt'), 'utf8')).toBe('n')
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
    expect(await next.sandboxes.markerOf(path)).toBeDefined()
    expect(next.planData).not.toHaveBeenCalled()
  })

  it('geht, wenn sie unverändert ist: Der Vermerk steht vor der ersten gelöschten Datei', async () => {
    await crashBeforeCount()
    const settled: unknown[] = []
    const next = nextStart(0, {
      discard: async (folder, options) => {
        settled.push((await markerOf(box(aside)))?.deletionSettledAt)
        return real.discard(folder, options)
      }
    })
    expect(await next.tidy()).toEqual({ finished: [aside], remaining: [], restored: [] })
    expect(settled).toEqual([NOW + 1, NOW + 1])
    expect(await readdir(root)).toEqual([])
    expect(next.forget).toHaveBeenCalledOnce()
  })

  it.each<[string, (abort: () => void) => Promise<ReturnType<typeof changed>>]>([
    ['unbekannt ist', async () => ({ reason: 'unknown' })],
    ['bis zum Ende der App nicht feststeht', (abort) => (abort(), new Promise(() => {}))]
  ])('kommt zurück, wenn der Stand %s', async (_name, count) => {
    const path = await crashBeforeCount()
    const ending = new AbortController()
    const next = deletionIn(root)
    next.work.changes = () => count(() => ending.abort())
    expect(await next.finishRemainders({ signal: ending.signal })).toMatchObject({ restored: [{ path }] })
    expect((await readdir(root)).sort()).toEqual(both(own))
  })

  it('kommt zurück, wenn ihre Worktrees noch am alten Ort liegen, ohne ein Zählen, das sie nicht sähe', async () => {
    const { reached, here } = crash()
    const target = deletionIn(root, { folders: endingAt((from) => from.endsWith('.worktrees'), here) })
    const path = await target.sandbox()
    void target.removeUnchanged(path, never())
    await reached
    expect((await readdir(root)).sort()).toEqual([aside, `${own}.worktrees`])
    const next = nextStart(0)
    expect(await next.tidy()).toMatchObject({ restored: [{ path }] })
    expect(next.count).not.toHaveBeenCalled()
    expect((await readdir(root)).sort()).toEqual(both(own))
  })

  it('kommt auch zurück, wenn nach dem Umbenennen Sandbox und Worktrees getrennt gehalten werden', async () => {
    const move: SandboxFolders['move'] = async (folder, ...rest) =>
      basename(folder) === own ? real.move(folder, ...rest) : { reason: 'locked' }
    const target = deletionIn(root, { folders: { move } })
    const path = await target.sandbox()
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'changed' })
    expect((await readdir(root)).sort()).toEqual([aside, `${own}.worktrees`])
    expect(await nextStart(0).tidy()).toMatchObject({ finished: [], remaining: [], restored: [{ path }] })
    expect((await readdir(root)).sort()).toEqual(both(own))
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
  })

  it('kommt auch zurück, wenn die App beim Zurücklegen noch einmal endet', async () => {
    const path = await crashBeforeCount()
    const { reached, here } = crash()
    void nextStart(
      1,
      endingAt((from) => from === aside, here)
    ).tidy()
    await reached
    expect(await nextStart(1).tidy()).toMatchObject({ restored: [{ path }] })
    expect((await readdir(root)).sort()).toEqual(both(own))
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
  })

  it('bleibt liegen, solange sie nicht zurück kann, und kommt beim nächsten Start', async () => {
    const path = await crashBeforeCount()
    const held = nextStart(1, { move: async () => ({ reason: 'locked' }) })
    expect(await held.tidy()).toEqual({ finished: [], remaining: [aside], restored: [] })
    // Nur die Sandbox selbst ist gehalten: Ihre Worktrees bleiben bei ihr.
    const move: SandboxFolders['move'] = async (folder, ...rest) =>
      basename(folder) === aside ? { reason: 'locked' } : real.move(folder, ...rest)
    expect(await nextStart(1, { move }).tidy()).toMatchObject({ remaining: [aside] })
    expect((await readdir(root)).sort()).toEqual(both(aside))
    expect(await nextStart(1).tidy()).toMatchObject({ restored: [{ path }] })
  })

  it('bleibt liegen, wenn ihr Name wieder vergeben ist', async () => {
    const path = await crashBeforeCount()
    await marked(path, 'abc23a')
    expect(await nextStart(1).tidy()).toEqual({ finished: [], remaining: [aside], restored: [] })
    expect((await readdir(root)).sort()).toEqual([...both(aside), own])
    expect(await readFile(box(aside, 'inhalt.txt'), 'utf8')).toBe('x')
  })

  it('ein Fehler bei einem Rest hält die anderen nicht auf', async () => {
    await mkdir(root, { recursive: true })
    for (const id of ['abc234', 'abc235']) await marked(box(`.loeschen-${id}`), id)
    const kind: SandboxFolders['kind'] = async (folder) => {
      if (basename(folder) === '.loeschen-abc235') throw new Error('Platte')
      return real.kind(folder)
    }
    const report = await nextStart(1, { kind }).tidy()
    expect(report).toMatchObject({ remaining: ['.loeschen-abc235'], restored: [{ path: box('sandbox-abc234') }] })
  })
})

describe('wenn das Löschen feststeht', () => {
  it.each(['remove', 'removeUnchanged'] as const)('bringt der nächste Start %s ohne Zählen zu Ende', async (way) => {
    const { reached, here } = crash()
    const target = deletionIn(root, { folders: { discard: here } })
    const path = await target.sandbox()
    if (way === 'remove') target.work.changes = async () => changed(3)
    void target[way](path, never())
    await reached
    expect((await readdir(root)).sort()).toEqual(both(aside))
    const next = nextStart(3)
    expect(await next.tidy()).toEqual({ finished: [aside], remaining: [], restored: [] })
    expect(next.count).not.toHaveBeenCalled()
    expect(await readdir(root)).toEqual([])
  })

  it('auch wenn die App nach einer Zustimmung vor dem Umbenennen der Worktrees endet', async () => {
    const { reached, here } = crash()
    const target = deletionIn(root, { folders: endingAt((from) => from.endsWith('.worktrees'), here) })
    void target.remove(await target.sandbox(), never())
    await reached
    const next = nextStart(3)
    expect(await next.tidy()).toMatchObject({ finished: [aside] })
    expect(next.count).not.toHaveBeenCalled()
    expect(await readdir(root)).toEqual([])
  })
})

describe('ein Vermerk gilt nur für sein Löschen', () => {
  it('verschwindet, wenn das Löschen nach der Zustimmung scheitert', async () => {
    const target = deletionIn(root, { folders: { move: async () => ({ reason: 'locked' }) } })
    const path = await target.sandbox()
    expect(await target.remove(path, never())).toEqual({ reason: 'busy' })
    expect(await readFile(markerFile(path), 'utf8')).not.toContain('deletionSettledAt')
  })

  /** Eine Sandbox, bei der die App nach der Zustimmung, aber vor dem Umbenennen endete. */
  async function stale() {
    const { reached, here } = crash()
    const target = deletionIn(root, { folders: endingAt((_from, to) => to === aside, here) })
    const path = await target.sandbox()
    void target.remove(path, never())
    await reached
    expect((await markerOf(path))?.deletionSettledAt).toBe(NOW + 1)
    return path
  }

  it('gilt nach einem Absturz vor dem Umbenennen nicht für ein späteres stilles Löschen', async () => {
    const path = await stale()
    await crashBeforeCount(path)
    expect(await nextStart(1).tidy()).toMatchObject({ restored: [{ path }] })
    expect(await readFile(join(path, 'inhalt.txt'), 'utf8')).toBe('x')
  })

  it('gilt auch nicht für die Quelle beim Behalten auf einem anderen Laufwerk', async () => {
    const path = await stale()
    const place = join(temp, 'projekte') as AbsolutePath
    await mkdir(place)
    const drives = sandboxFolders(async (from, to) => {
      if (from.startsWith(root) !== to.startsWith(root)) throw Object.assign(new Error('EXDEV'), { code: 'EXDEV' })
      await rename(from, to)
    })
    const { reached, here } = crash()
    let copied = false
    const stamp: SandboxFolders['stamp'] = async (folder) => (copied ? here() : drives.stamp(folder))
    const move: SandboxFolders['move'] = async (folder, parent, name, signal) => {
      copied ||= name === aside
      return drives.move(folder, parent, name, signal)
    }
    void deletionIn(root, { folders: { ...drives, stamp, move } }).keeping.move(path, place, { signal: never() })
    await reached
    expect(await nextStart(1).tidy()).toMatchObject({ restored: [{ path }] })
  })
})

describe('lässt sich der Vermerk nicht schreiben', () => {
  it.each(['remove', 'removeUnchanged'] as const)('bleibt bei %s alles an seinem Platz: failed', async (way) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    await chmod(markerFile(path), 0o444)
    expect(await target[way](path, never())).toEqual({ reason: 'failed' })
    expect((await readdir(root)).sort()).toEqual(both(own))
    expect(await readFile(join(path, 'inhalt.txt'), 'utf8')).toBe('x')
    expect(target.forget).not.toHaveBeenCalled()
    await chmod(markerFile(path), 0o644)
  })

  /** Nach dem letzten Zählen scheitert der Vermerk, und ein Programm hält den Ordner: Zurück geht es nicht. */
  async function stuck(written: (write: () => Promise<UpdateResult>) => Promise<UpdateResult>) {
    const update = (folder: AbsolutePath, entry: EntryPath, change: UpdateChange<string>) =>
      written(() => environmentFiles.update(folder, entry, change))
    const move: SandboxFolders['move'] = async (folder, ...rest) =>
      basename(folder).startsWith(aside) ? { reason: 'locked' } : real.move(folder, ...rest)
    const target = deletionIn(root, { folders: { move }, files: { update } })
    const path = await target.sandbox()
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'failed' })
    expect((await readdir(root)).sort()).toEqual(both(aside))
    expect(target.forget).not.toHaveBeenCalled()
    return path
  }

  it('und geht es nicht zurück, behält der Rest seine Markierung, und der nächste Start zählt', async () => {
    const path = await stuck(async () => ({ reason: 'denied' }))
    expect(await markerOf(box(aside))).not.toHaveProperty('deletionSettledAt')
    const next = nextStart(1)
    expect(await next.tidy()).toMatchObject({ finished: [], remaining: [], restored: [{ path }] })
    expect(next.count).toHaveBeenCalledOnce()
    expect((await readdir(root)).sort()).toEqual(both(own))
  })

  it('nimmt einen Vermerk wieder weg, der trotz Fehler geschrieben wurde', async () => {
    let calls = 0
    const path = await stuck(async (write) => {
      const written = await write()
      return calls++ === 0 ? { reason: 'failed' } : written
    })
    expect(await markerOf(box(aside))).not.toHaveProperty('deletionSettledAt')
    expect(await nextStart(1).tidy()).toMatchObject({ restored: [{ path }] })
  })

  it('verliert der Rest seine Markierung nur, wenn der Vermerk auch nicht wieder weggeht', async () => {
    let calls = 0
    await stuck(async (write) => {
      if (calls++ === 0) await write()
      return { reason: 'failed' }
    })
    expect(await readdir(box(aside, '.minimap'))).toEqual([])
    const next = nextStart(0)
    expect(await next.tidy()).toEqual({ finished: [], remaining: [aside], restored: [] })
    expect(await readFile(box(aside, 'inhalt.txt'), 'utf8')).toBe('x')
    expect(await readFile(box(`${aside}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
  })

  it('kommt auch ein Rest zurück, statt ohne ihn zu verschwinden', async () => {
    const path = await crashBeforeCount()
    await chmod(markerFile(box(aside)), 0o444)
    expect(await nextStart(0).tidy()).toMatchObject({ restored: [{ path }] })
    await chmod(markerFile(path), 0o644)
  })
})

it('hält einen unlesbaren Vermerk nicht für einen', async () => {
  const path = await crashBeforeCount()
  const text = await readFile(markerFile(box(aside)), 'utf8')
  await writeFile(markerFile(box(aside)), text.replace('{', '{ "deletionSettledAt": "ja",'))
  expect(await nextStart(1).tidy()).toMatchObject({ restored: [{ path }] })
})
