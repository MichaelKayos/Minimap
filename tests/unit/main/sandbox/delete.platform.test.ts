// ADR 0048: eine Sandbox löschen. Echte Ordner und Verweise in einem Temp-Ordner; Sessions und Programme als Attrappen.
import { mkdir, readdir, readFile, rename, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { basename, join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { discardFolder } from '@src/main/adapters/node-files/discard-folder'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { FAKE_COMMIT } from '@tests/fakes/sandbox-git'
import { sid } from '@tests/fakes/session-id'
import { agent, changed, deletionIn, marked, never, NOW, snapshot, tempPlace } from './deletion.testutil'

let temp: string
let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => {
  ;({ temp, root, clean } = await tempPlace())
})
afterEach(() => clean())

const at = (...parts: string[]) => absolutePath(join(temp, ...parts))
const box = (...parts: string[]) => absolutePath(join(root, ...parts))
const markerOf = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(join(path, '.minimap', 'sandbox.json'), 'utf8'))
const failing = (code: string) => Object.assign(new Error(code), { code })
const notDeleted = (reason: string) => ({ notDeleted: { reason, at: NOW + 1 } })

describe('Löschen nur mit Beleg', () => {
  it('entfernt die Sandbox, ihre Worktrees und danach die eigenen Daten; der Nachbar bleibt', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox({ created: true })
    const other = await target.sandbox()
    const before = await snapshot(other)
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect((await readdir(root)).sort()).toEqual([other, `${other}.worktrees`].map((one) => one.slice(root.length + 1)))
    expect(await snapshot(other)).toEqual(before)
    expect(target.planData).toHaveBeenCalledExactlyOnceWith([path, `${path}.worktrees`])
    expect(target.forget).toHaveBeenCalledTimes(1)
  })

  const own = 'sandbox-abc234'
  it.each<[string, string, () => Promise<unknown>, string]>([
    ['ohne Markierung', 'not-sandbox', () => mkdir(box(own), { recursive: true }), own],
    ['eines anderen Profils', 'not-sandbox', () => marked(box(own), 'abc234', 'fremd'), own],
    ['mit fremder Kennung', 'not-sandbox', () => marked(box(own), 'abc235'), own],
    ['mit anderem Namen', 'not-sandbox', () => marked(box('projekt'), 'abc234'), 'projekt'],
    ['mit Markierung außerhalb', 'outside-root', () => marked(at(own), 'abc234'), `../../${own}`],
    ['tiefer im Sandbox-Ordner', 'outside-root', () => marked(box('x', own), 'abc234'), `x/${own}`],
    ['für alle Sandboxes', 'outside-root', () => mkdir(root, { recursive: true }), '.'],
    ['den es nicht gibt', 'outside-root', () => mkdir(root, { recursive: true }), own]
  ])('lässt einen Ordner %s: %s', async (_name, reason, prepare, name) => {
    await mkdir(root, { recursive: true })
    await prepare()
    const before = await snapshot(temp)
    const target = deletionIn(root)
    expect(await target.remove(box(name), never())).toEqual({ reason })
    expect(await target.use(box(name), never())).toEqual({ reason })
    expect(await snapshot(temp)).toEqual(before)
    expect(target.planData).not.toHaveBeenCalled()
  })

  it('folgt keinem Verweis zu einer Sandbox oder nach draußen', async () => {
    const real = await marked(box('sandbox-abc234'), 'abc234')
    await marked(at('draussen'), 'abc235')
    await symlink(at('draussen'), box('sandbox-abc235'), 'junction')
    await symlink(real, box('sandbox-abc236'), 'junction')
    await symlink(real, at('anderswo'), 'junction')
    const before = await snapshot(temp)
    const target = deletionIn(root)
    expect(await target.remove(box('sandbox-abc235'), never())).toEqual({ reason: 'outside-root' })
    expect(await target.remove(box('sandbox-abc236'), never())).toEqual({ reason: 'not-sandbox' })
    expect(await target.remove(at('anderswo'), never())).toEqual({ reason: 'not-sandbox' })
    expect(await snapshot(temp)).toEqual(before)
  })

  it('prüft direkt vor dem Umbenennen noch einmal', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.planData.mockImplementation(async () => {
      await unlink(join(path, '.minimap', 'sandbox.json'))
      return target.forget
    })
    expect(await target.remove(path, never())).toEqual({ reason: 'not-sandbox' })
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
    expect(await readdir(join(path, '.minimap'))).not.toContain('sandbox.json')
    expect(target.forget).not.toHaveBeenCalled()
  })
})

describe('Verweise', () => {
  it('entfernt sie in Sandbox und Worktrees, ihr Ziel behält alles', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    await mkdir(at('install', 'paket'), { recursive: true })
    await writeFile(at('install', 'paket', 'a.js'), 'a')
    await symlink(at('install'), join(path, 'node_modules'), 'junction')
    await symlink(at('install'), join(`${path}.worktrees`, 'ast', 'node_modules'), 'junction')
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect(await readdir(root)).toEqual([])
    expect(await readFile(at('install', 'paket', 'a.js'), 'utf8')).toBe('a')
  })

  it('entfernt den Ordner der Worktrees nur als Verweis und sieht an seinem Ziel nach Fremden', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    await rename(`${path}.worktrees`, at('verlegt'))
    await symlink(at('verlegt'), `${path}.worktrees`, 'junction')
    target.work.agents = [agent(at('verlegt', 'ast'))]
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    target.work.agents = []
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect(await readdir(root)).toEqual([])
    expect(await readFile(at('verlegt', 'ast', 'w.txt'), 'utf8')).toBe('w')
  })

  it('löscht einen Worktree an einem anderen Ort nie, sieht aber dort nach', async () => {
    const outside = at('anderswo', 'ast')
    await mkdir(outside, { recursive: true })
    await writeFile(join(outside, 'w.txt'), 'w')
    const target = deletionIn(root)
    const path = await target.sandbox()
    await mkdir(join(path, '.git', 'worktrees', 'ast'), { recursive: true })
    await writeFile(join(path, '.git', 'worktrees', 'ast', 'gitdir'), `${join(outside, '.git')}\n`)
    target.work.agents = [agent(outside)]
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    target.work.agents = []
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect(await readFile(join(outside, 'w.txt'), 'utf8')).toBe('w')
  })

  it('bleibt, wenn das Verzeichnis der Worktrees sich nicht lesen lässt', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    await mkdir(join(path, '.git', 'worktrees', 'ast'), { recursive: true })
    await writeFile(join(path, '.git', 'worktrees', 'ast', 'gitdir'), '')
    expect(await target.use(path, never())).toEqual({ use: 'foreign' })
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    expect(await readFile(join(path, '.git', 'worktrees', 'ast', 'gitdir'), 'utf8')).toBe('')
  })

  it('kennt einen Worktree auch mit relativem Pfad', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const entry = join(path, '.git', 'worktrees', 'ast')
    await mkdir(entry, { recursive: true })
    await writeFile(join(entry, 'gitdir'), join(relative(entry, at('anderswo', 'ast')), '.git'))
    target.work.agents = [agent(at('anderswo', 'ast', 'src'))]
    expect(await target.use(path, never())).toEqual({ use: 'foreign' })
  })
})

describe('Fremdes hält das Löschen auf, Eigenes endet', () => {
  it.each<[string, (path: string) => Parameters<typeof agent>]>([
    ['in der Sandbox', (path) => [path]],
    ['in einem Unterordner', (path) => [join(path, 'src')]],
    ['in einem Worktree', (path) => [join(`${path}.worktrees`, 'ast')]],
    ['in einem Terminal', (path) => [path, { kind: 'interactive', attachId: undefined }]],
    ['ohne Prozess, aber nicht beendet', (path) => [path, { pid: undefined, status: undefined, state: 'done' }]],
    ['ohne lesbaren Ordner', () => [undefined]],
    ['mit einem Ordner, der kein voller Pfad ist', () => ['src']]
  ])('lässt alles bei einer fremden Session %s', async (_name, where) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.agents = [agent(...where(path))]
    expect(await target.use(path, never())).toEqual({ use: 'foreign' })
    expect(await markerOf(path)).not.toHaveProperty('notDeleted')
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    expect(await target.sandboxes.markerOf(path)).toMatchObject(notDeleted('foreign-writer'))
    expect(await readdir(root)).toHaveLength(2)
    expect(target.work.stopped).toEqual([])
    expect(target.work.open).toBe(true)
    expect(target.forget).not.toHaveBeenCalled()
  })

  it.each([
    ['die Liste nicht lesbar ist', { unreadable: true }],
    ['eine andere Instanz dort schreibt', { elsewhere: true }]
  ])('lehnt ab, wenn %s', async (_name, changes) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    Object.assign(target.work, changes)
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    expect(await readdir(root)).toHaveLength(2)
  })

  it('stört sich nicht an Sessions daneben und an beendeten', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.agents = [agent(`${path}x`), agent(temp), agent(path, { pid: undefined, state: 'stopped' })]
    expect(await target.use(path, never())).toEqual({ use: 'free' })
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect(target.work.stopped).toEqual([])
  })

  it('beendet eigene Sessions und Terminals, dann löscht es', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.agents = [agent(path)]
    target.work.started.add('aaaa1111')
    expect(await target.use(path, never())).toEqual({ use: 'own' })
    expect(target.work.stopped).toEqual([])
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect(target.work.stopped).toEqual([sid('s1')])
  })

  it('bleibt mit busy, wenn Eigenes nicht endet', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    Object.assign(target.work, { open: true, ends: false })
    expect(await target.remove(path, never())).toEqual({ reason: 'busy' })
    expect(await markerOf(path)).toMatchObject({ profile: 'profil', ...notDeleted('busy') })
    expect(await readdir(root)).toHaveLength(2)
  })

  it('bleibt mit busy, wenn Eigenes bis zur Frist nicht endet', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const deadline = new AbortController()
    target.work.open = true
    target.work.onEnd = () => {
      deadline.abort()
      return new Promise(() => {})
    }
    expect(await target.remove(path, deadline.signal)).toEqual({ reason: 'busy' })
    expect(await readdir(root)).toHaveLength(2)
  })

  it('sieht nach dem Beenden noch einmal nach Fremden', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.onEnd = async () => void (target.work.agents = [agent(path)])
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    expect(await readdir(root)).toHaveLength(2)
  })

  it('fragt die Anbieter nur einmal, wenn nichts zu beenden war', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    expect(await target.remove(path, never())).not.toHaveProperty('reason')
    expect(target.work.asked).toBe(1)
  })

  it('fragt nach dem Beenden noch einmal, aber nicht davor ein zweites Mal', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.agents = [agent(path)]
    target.work.started.add('aaaa1111')
    expect(await target.remove(path, never())).not.toHaveProperty('reason')
    expect(target.work.asked).toBe(2)
  })

  it('fragt für mehrere Sandboxes zugleich nur einmal', async () => {
    const target = deletionIn(root)
    const paths = [await target.sandbox(), await target.sandbox(), await target.sandbox()]
    await Promise.all(paths.map((path) => target.use(path, never())))
    expect(target.work.asked).toBe(1)
  })
})

describe('Umbenennen und Frist', () => {
  it.each(['EBUSY', 'EPERM', 'EACCES'])('lässt die Sandbox bei %s unverändert: busy', async (code) => {
    const path = await deletionIn(root).sandbox()
    const before = await snapshot(root)
    const move = vi.fn(async () => Promise.reject(failing(code)))
    const held = deletionIn(root, { folders: { move: sandboxFolders(move, async () => {}).move } })
    expect(await held.remove(path, never())).toEqual({ reason: 'busy' })
    expect(await markerOf(path)).toMatchObject(notDeleted('busy'))
    const marker = join(path, '.minimap', 'sandbox.json')
    expect({ ...(await snapshot(root)), [marker]: '' }).toEqual({ ...before, [marker]: '' })
    expect(held.forget).not.toHaveBeenCalled()
  })

  it('nennt einen anderen Fehler beim Umbenennen failed', async () => {
    const path = await deletionIn(root).sandbox()
    const held = deletionIn(root, { folders: { move: async () => ({ reason: 'failed' }) } })
    expect(await held.remove(path, never())).toEqual({ reason: 'failed' })
    expect(await markerOf(path)).toMatchObject(notDeleted('failed'))
  })

  it('benennt die Sandbox zurück, wenn ihre Worktrees gehalten werden', async () => {
    const path = await deletionIn(root).sandbox()
    const move = (from: string, to: string) =>
      from.endsWith('.worktrees') ? Promise.reject(failing('EBUSY')) : rename(from, to)
    const held = deletionIn(root, { folders: { move: sandboxFolders(move, async () => {}).move } })
    expect(await held.remove(path, never())).toEqual({ reason: 'busy' })
    expect(await markerOf(path)).toMatchObject(notDeleted('busy'))
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
    expect(await readdir(root)).toHaveLength(2)
    expect(held.forget).not.toHaveBeenCalled()
  })

  it('lässt bei Ablauf der Frist einen erkennbaren Rest und entfernt die eigenen Daten trotzdem', async () => {
    const deadline = new AbortController()
    const slow = async (path: string) => {
      await unlink(path)
      deadline.abort()
    }
    const path = await deletionIn(root).sandbox()
    const target = deletionIn(root, {
      folders: { discard: (folder, options) => discardFolder(folder, options, { unlink: slow }) }
    })
    expect(await target.remove(path, deadline.signal)).toEqual({ deleted: true, remainder: true })
    expect((await readdir(root)).filter((name) => !name.startsWith('.loeschen-'))).toEqual([])
    expect(await markerOf(box('.loeschen-abc23a'))).toMatchObject({ id: 'abc23a', profile: 'profil' })
    expect(target.forget).toHaveBeenCalledTimes(1)
  })

  it('löscht nach abgelaufener Frist gar nicht erst', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    expect(await target.remove(path, AbortSignal.abort())).toHaveProperty('reason')
    expect(await readdir(root)).toHaveLength(2)
  })

  it('macht aus Fehlern nach dem Umbenennen kein gescheitertes Löschen, davor einen Grund', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.planData.mockRejectedValueOnce(new Error('Platte'))
    expect(await target.remove(path, never())).toEqual({ reason: 'failed' })
    target.forget.mockRejectedValueOnce(new Error('Platte'))
    expect(await target.remove(path, never())).toEqual({ deleted: true, remainder: false })
    expect(target.log.error).toHaveBeenCalledTimes(2)
  })

  it('gibt zwei Aufrufen für dieselbe Sandbox ein Ergebnis', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const results = await Promise.all([target.remove(path, never()), target.remove(path, never())])
    expect(results).toEqual(Array(2).fill({ deleted: true, remainder: false }))
    expect(target.planData).toHaveBeenCalledTimes(1)
  })

  it('legt keine Markierung an, wo keine mehr ist', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.onEnd = async () => {
      await rm(join(path, '.minimap'), { recursive: true })
      target.work.agents = [agent(path)]
    }
    expect(await target.remove(path, never())).toEqual({ reason: 'foreign-writer' })
    expect(await readdir(path)).not.toContain('.minimap')
  })
})

describe('ohne Rückfrage nur unverändert', () => {
  it('löscht eine unveränderte Sandbox', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    expect(await target.removeUnchanged(path, never())).toEqual({ deleted: true, remainder: false })
    expect(await readdir(root)).toEqual([])
  })

  it('beendet nichts Eigenes: Läuft dort etwas, bleibt sie, ohne „Nicht gelöscht“', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.onEnd = async () => expect.unreachable()
    const before = await snapshot(root)
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'running' })
    target.work.open = false
    target.work.agents = [agent(path)]
    target.work.started.add('aaaa1111')
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'running' })
    expect(target.work.stopped).toEqual([])
    expect(await snapshot(root)).toEqual(before)
  })

  it('bleibt, wenn eine Änderung erst kurz vor dem Umbenennen entsteht, ohne „Nicht gelöscht“', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.planData.mockImplementationOnce(async () => {
      await writeFile(join(path, 'neu.txt'), 'n')
      target.work.changes = async () => changed(1)
      return target.forget
    })
    const marker = await markerOf(path)
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'changed' })
    expect((await readdir(root)).sort()).toEqual([basename(path), `${basename(path)}.worktrees`])
    expect(await readFile(join(path, 'neu.txt'), 'utf8')).toBe('n')
    expect(await markerOf(path)).toEqual(marker)
    expect(target.forget).not.toHaveBeenCalled()
  })

  it('legt alles zurück, wenn zwischen dem Zählen und dem Umbenennen noch etwas gespeichert wurde', async () => {
    const path = await deletionIn(root).sandbox()
    const { move } = sandboxFolders(undefined, async () => {})
    const target = deletionIn(root, {
      folders: {
        move: async (...given) => {
          if (given[0] === path) {
            await writeFile(join(path, 'neu.txt'), 'n')
            target.work.changes = async () => changed(1)
          }
          return move(...given)
        }
      }
    })
    const marker = await markerOf(path)
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'changed' })
    expect((await readdir(root)).sort()).toEqual([basename(path), `${basename(path)}.worktrees`])
    expect(await readFile(join(path, 'neu.txt'), 'utf8')).toBe('n')
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
    expect(await markerOf(path)).toEqual(marker)
    expect(target.forget).not.toHaveBeenCalled()
  })

  it('sieht am beiseitegelegten Ordner nach, mit dem ersten Commit der Markierung', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const looks: unknown[][] = []
    target.work.changes = async (...given) => (looks.push(given), changed(0))
    expect(await target.removeUnchanged(path, never())).toEqual({ deleted: true, remainder: false })
    const aside = { path: box(`.loeschen-${basename(path).slice(-6)}`), firstCommit: FAKE_COMMIT }
    expect(looks).toEqual([[path], [path, aside]])
  })

  it.each<[string, (abort: () => void) => Promise<ReturnType<typeof changed>>]>([
    ['nicht gelingt', async () => ({ reason: 'unknown' })],
    ['an der Frist scheitert', (abort) => (abort(), new Promise(() => {}))]
  ])('legt alles zurück, wenn der zweite Blick %s', async (_name, second) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const before = await snapshot(root)
    const deadline = new AbortController()
    target.work.changes = async (_path, aside) => (aside ? second(() => deadline.abort()) : changed(0))
    expect(await target.removeUnchanged(path, deadline.signal)).toEqual({ reason: 'changed' })
    expect(await snapshot(root)).toEqual(before)
  })

  it('geht es nicht zurück, zählt der nächste Start noch einmal und bringt sie an ihren Platz', async () => {
    const path = await deletionIn(root).sandbox()
    const { move } = sandboxFolders(undefined, async () => {})
    const target = deletionIn(root, {
      folders: {
        move: async (...given) => (given[0].includes('.loeschen-') ? { reason: 'locked' as const } : move(...given))
      }
    })
    target.work.changes = async (_path, aside) => changed(aside ? 1 : 0)
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'changed' })
    expect(target.forget).not.toHaveBeenCalled()
    const aside = `.loeschen-${basename(path).slice(-6)}`
    expect((await readdir(root)).sort()).toEqual([aside, `${aside}.worktrees`])
    const next = deletionIn(root)
    next.work.changes = async () => changed(1)
    const report = await next.finishRemainders({ signal: never() })
    expect(report).toMatchObject({ finished: [], remaining: [], restored: [{ path }] })
    expect((await readdir(root)).sort()).toEqual([basename(path), `${basename(path)}.worktrees`])
    expect(await readFile(join(path, 'inhalt.txt'), 'utf8')).toBe('x')
    expect(await readFile(join(`${path}.worktrees`, 'ast', 'w.txt'), 'utf8')).toBe('w')
  })

  it.each<[string, () => Promise<ReturnType<typeof changed>>]>([
    ['unbekannt ist', async () => ({ reason: 'unknown' })],
    ['sich nicht lesen lässt', () => Promise.reject(new Error('kaputt'))]
  ])('bleibt, wenn der Stand %s', async (_name, changes) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.changes = changes
    const before = await snapshot(root)
    expect(await target.removeUnchanged(path, never())).toEqual({ reason: 'changed' })
    expect(await snapshot(root)).toEqual(before)
  })

  it('wartet auf das Zählen nicht länger als die Frist', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const deadline = new AbortController()
    target.work.changes = () => {
      deadline.abort()
      return new Promise(() => {})
    }
    expect(await target.removeUnchanged(path, deadline.signal)).toEqual({ reason: 'changed' })
    expect(await readdir(root)).toHaveLength(2)
  })

  it('löscht nach einer Zustimmung auch, wenn gerade ein stilles Löschen an den Änderungen scheitert', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.changes = async () => changed(1)
    const results = await Promise.all([target.removeUnchanged(path, never()), target.remove(path, never())])
    expect(results).toEqual([{ reason: 'changed' }, { deleted: true, remainder: false }])
  })
})
