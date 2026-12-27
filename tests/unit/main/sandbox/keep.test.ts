// ADR 0048: eine Sandbox behalten. Echte Ordner und Verweise in einem Temp-Ordner; Sessions und Git als Attrappen.
import { appendFile, copyFile, mkdir, readdir, readFile, rename, symlink, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFolder } from '@src/main/adapters/node-files/copy-folder'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import type { SandboxFolders } from '@src/main/ports/sandbox-folders'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { parseSandboxMarker } from '@src/shared/sandbox/marker'
import { agent, deletionIn, marked, never, NOW, snapshot, tempPlace } from './deletion.testutil'

// Echte Ordner: unter Last dauert ein Fall länger als die Vorgabe von 5 s.
vi.setConfig({ testTimeout: 20_000 })

let temp: string
let root: AbsolutePath
let clean: () => Promise<void>
let place: AbsolutePath
beforeEach(async () => {
  ;({ temp, root, clean } = await tempPlace())
  place = at('projekte')
  await mkdir(place)
})
afterEach(() => clean())

const at = (...parts: string[]) => absolutePath(join(temp, ...parts))
const failing = (code: string) => Object.assign(new Error(code), { code })
const options = (more: { signal?: AbortSignal; endOwn?: boolean } = {}) => ({ signal: never(), ...more })
const noWait = async () => {}

/** `rename` wie zwischen zwei Laufwerken: Nur innerhalb des Sandbox-Ordners oder des neuen Orts geht es. */
const twoDrives = async (from: string, to: string) => {
  if (from.startsWith(root) !== to.startsWith(root)) throw failing('EXDEV')
  await rename(from, to)
}
const otherDrive = (more: Partial<SandboxFolders> = {}) => ({
  folders: { move: sandboxFolders(twoDrives, noWait).move, ...more }
})
/** Kopieren mit einem Schritt je Datei, den der Fall stört. */
const copying = (step: (from: string, to: string) => Promise<unknown>): Pick<SandboxFolders, 'copy'> => ({
  async copy(folder, parent, name, signal) {
    const path = absolutePath(join(parent, name))
    const copyOne = async (from: string, to: string) => {
      await copyFile(from, to)
      await step(from, to)
    }
    const copied = await copyFolder(folder, path, signal, { copyFile: copyOne })
    return 'reason' in copied ? copied : { path, ...copied }
  }
})

/** Inhalt unter einem Ordner, relativ und ohne die Markierung. */
async function contents(...folders: string[]) {
  const all = await Promise.all(
    folders.map(async (folder) =>
      Object.entries(await snapshot(folder)).map(([path, text]) => [path.slice(folder.length), text])
    )
  )
  return Object.fromEntries(all.flat().filter(([path]) => !path?.endsWith('sandbox.json')))
}

describe.each<[string, () => Parameters<typeof deletionIn>[1]]>([
  ['auf demselben Laufwerk', () => ({})],
  ['auf ein anderes Laufwerk', () => otherDrive()]
])('Behalten %s', (_name, parts) => {
  it('zieht mit Worktrees um und ist danach ein gewöhnlicher Ordner', async () => {
    const target = deletionIn(root, parts())
    const path = await target.sandbox()
    const other = await target.sandbox()
    const kept = join(place, basename(path))
    const exclude = join(path, '.git', 'info', 'exclude')
    await mkdir(join(path, '.git', 'info'), { recursive: true })
    await writeFile(exclude, '/.minimap/sandbox.json\neigenes\n')
    const before = await contents(path, `${path}.worktrees`)

    expect(await target.keeping.move(path, place, options())).toEqual({ kept: true, path: kept, gaps: [] })
    expect((await readdir(place)).sort()).toEqual([basename(path), `${basename(path)}.worktrees`])
    expect((await readdir(root)).sort()).toEqual([basename(other), `${basename(other)}.worktrees`])
    expect(await contents(kept, `${kept}.worktrees`)).toEqual({ ...before, [join('/.git/info/exclude')]: 'eigenes\n' })
    expect(await readdir(join(kept, '.minimap'))).not.toContain('sandbox.json')
    expect(target.remember.mock.calls).toEqual([[kept, NOW + 2]])
    expect(target.planData).toHaveBeenCalledExactlyOnceWith([path, `${path}.worktrees`])
    expect(target.forget).toHaveBeenCalledExactlyOnceWith([kept, `${kept}.worktrees`])
    expect(target.log.error).not.toHaveBeenCalled()
  })

  it('berechnet die eigenen Daten vor dem Umzug und entfernt sie danach', async () => {
    const target = deletionIn(root, parts())
    const path = await target.sandbox()
    const seen: boolean[] = []
    const isThere = async () => seen.push((await readdir(root)).includes(basename(path)))
    target.planData.mockImplementation(async () => {
      await isThere()
      return target.forget
    })
    target.forget.mockImplementation(async () => Boolean(await isThere()))
    await target.keeping.move(path, place, options())
    expect(seen).toEqual([true, false])
  })

  it('verbindet Worktrees am neuen Ort, im Ordner selbst und an einem anderen Ort neu', async () => {
    const target = deletionIn(root, parts())
    const path = await target.sandbox()
    const outside = at('anderswo', 'ast')
    const inner = join(path, '.claude', 'worktrees', 'innen')
    for (const folder of [outside, inner]) await mkdir(folder, { recursive: true })
    const all = { ast: join(`${path}.worktrees`, 'ast'), innen: inner, aussen: outside, weg: at('weg') }
    for (const [name, folder] of Object.entries(all)) {
      await mkdir(join(path, '.git', 'worktrees', name), { recursive: true })
      const written = join(folder, '.git').replaceAll('\\', '/')
      await writeFile(join(path, '.git', 'worktrees', name, 'gitdir'), `${written}\n`)
    }
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: [] })
    const kept = join(place, basename(path))
    const [repair, ...rest] = target.git.repairs
    expect(rest).toEqual([])
    expect(repair?.folder).toBe(kept)
    expect([...(repair?.worktrees ?? [])].sort()).toEqual(
      [join(`${kept}.worktrees`, 'ast'), join(kept, '.claude', 'worktrees', 'innen'), outside].sort()
    )
  })

  it('zieht auch ohne Worktrees um und ruft dann kein Git', async () => {
    const path = await marked(join(root, 'sandbox-abc234'), 'abc234')
    const target = deletionIn(root, parts())
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: [] })
    expect(await readdir(place)).toEqual(['sandbox-abc234'])
    expect(target.git.repairs).toEqual([])
  })

  it('nimmt Verweise als Verweise mit, ihr Ziel bleibt', async () => {
    const target = deletionIn(root, parts())
    const path = await target.sandbox()
    await mkdir(at('install'))
    await writeFile(at('install', 'a.js'), 'a')
    await symlink(at('install'), join(path, 'node_modules'), 'junction')
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: [] })
    expect(await readFile(join(place, basename(path), 'node_modules', 'a.js'), 'utf8')).toBe('a')
    expect(await readdir(at('install'))).toEqual(['a.js'])
  })

  it('gilt als behalten, wenn danach etwas nicht gelingt, und nennt es', async () => {
    const git = { ...deletionIn(root).git, repair: async () => ({ reason: 'failed' as const, detail: 'kaputt' }) }
    const target = deletionIn(root, { ...parts(), git })
    const path = await target.sandbox()
    await mkdir(join(path, '.git', 'worktrees', 'ast'), { recursive: true })
    await writeFile(join(path, '.git', 'worktrees', 'ast', 'gitdir'), join(`${path}.worktrees`, 'ast', '.git'))
    target.remember.mockReturnValue({ reason: 'io' })
    target.forget.mockRejectedValue(new Error('Platte'))
    expect(await target.keeping.move(path, place, options())).toMatchObject({
      kept: true,
      gaps: ['recents', 'links', 'data']
    })
    expect(target.log.error).toHaveBeenCalledTimes(3)
    expect(await readdir(join(place, basename(path), '.minimap'))).not.toContain('sandbox.json')
  })
})

describe('Gründe, aus denen sie bleibt', () => {
  /** Ruft auf und prüft, dass danach überall alles liegt wie vorher und sie weiter eine Sandbox ist. */
  async function stays(
    target: ReturnType<typeof deletionIn>,
    path: AbsolutePath,
    where: AbsolutePath,
    more: Parameters<typeof options>[0] = {}
  ) {
    const before = await snapshot(temp)
    const result = await target.keeping.move(path, where, options(more))
    expect(await snapshot(temp)).toEqual(before)
    expect(await target.sandboxes.markerOf(path)).toBeDefined()
    expect(target.forget).not.toHaveBeenCalled()
    expect(target.remember).not.toHaveBeenCalled()
    return result
  }

  it.each(['', '.worktrees'])('exists: Am Ort liegt schon der Ordner mit „%s“ am Namen', async (suffix) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    await mkdir(join(place, `${basename(path)}${suffix}`))
    expect(await stays(target, path, place)).toEqual({ reason: 'exists' })
  })

  it('invalid-place: im Sandbox-Ordner, in der Sandbox, in ihren Worktrees, auch über Verweise', async () => {
    const outside = at('anderswo', 'ast')
    await mkdir(outside, { recursive: true })
    const target = deletionIn(root)
    const path = await target.sandbox()
    await mkdir(join(path, '.git', 'worktrees', 'aussen'), { recursive: true })
    await writeFile(join(path, '.git', 'worktrees', 'aussen', 'gitdir'), join(outside, '.git'))
    await symlink(root, at('verweis'), 'junction')
    await symlink(join(path, '.minimap'), at('hinein'), 'junction')
    await writeFile(at('datei'), '')
    const places = [root, path, join(path, '.minimap'), `${path}.worktrees`, join(`${path}.worktrees`, 'ast')]
    for (const where of [...places, outside, at('verweis'), at('hinein'), at('datei'), at('fehlt')])
      expect(await stays(target, path, absolutePath(where))).toEqual({ reason: 'invalid-place' })
  })

  it('not-sandbox und outside-root wie beim Löschen', async () => {
    const target = deletionIn(root)
    await target.sandbox()
    await mkdir(join(root, 'sandbox-abc234'))
    await marked(at('sandbox-abc235'), 'abc235')
    const before = await snapshot(temp)
    const move = (path: string) => target.keeping.move(absolutePath(path), place, options())
    expect(await move(join(root, 'sandbox-abc234'))).toEqual({ reason: 'not-sandbox' })
    expect(await move(at('sandbox-abc235'))).toEqual({ reason: 'outside-root' })
    expect(await snapshot(temp)).toEqual(before)
  })

  it('running: Eigenes läuft; mit `endOwn` endet es, dann zieht sie um', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.agents = [agent(path)]
    target.work.started.add('aaaa1111')
    expect(await stays(target, path, place)).toEqual({ reason: 'running' })
    expect(target.work.stopped).toEqual([])
    expect(target.work.open).toBe(true)
    expect(await target.keeping.move(path, place, options({ endOwn: true }))).toMatchObject({ kept: true })
    expect(target.work.stopped).toEqual([sid('s1')])
  })

  it.each([false, true])('foreign-writer: Fremdes läuft, auch mit endOwn: %s', async (endOwn) => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    target.work.agents = [agent(join(`${path}.worktrees`, 'ast'))]
    expect(await stays(target, path, place, { endOwn })).toEqual({ reason: 'foreign-writer' })
    expect(target.work.open).toBe(true)
  })

  it('busy: Eigenes endet nicht', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    Object.assign(target.work, { open: true, ends: false })
    expect(await stays(target, path, place, { endOwn: true })).toEqual({ reason: 'busy' })
  })

  it('sieht direkt vor dem Umzug noch einmal nach', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.planData.mockImplementation(async () => {
      target.work.agents = [agent(path)]
      return target.forget
    })
    expect(await stays(target, path, place)).toEqual({ reason: 'foreign-writer' })
  })

  it.each([
    ['EBUSY', 'busy'],
    ['EPERM', 'busy'],
    ['ENOSPC', 'no-space'],
    ['EIO', 'failed']
  ])('nennt %s beim Umbenennen %s', async (code, reason) => {
    const move = () => Promise.reject(failing(code))
    const target = deletionIn(root, { folders: { move: sandboxFolders(move, noWait).move } })
    expect(await stays(target, await target.sandbox(), place)).toEqual({ reason })
  })

  it('zieht beide Ordner um oder keinen', async () => {
    const move = (from: string, to: string) =>
      from.endsWith('.worktrees') ? Promise.reject(failing('EBUSY')) : rename(from, to)
    const target = deletionIn(root, { folders: { move: sandboxFolders(move, noWait).move } })
    expect(await stays(target, await target.sandbox(), place)).toEqual({ reason: 'busy' })
  })

  it('denied: Am Ort darf Minimap nicht schreiben', async () => {
    const real = sandboxFolders()
    const create: SandboxFolders['create'] = async (parent, name) =>
      parent === place ? { reason: 'denied' } : real.create(parent, name)
    const target = deletionIn(root, { folders: { create } })
    expect(await stays(target, await target.sandbox(), place)).toEqual({ reason: 'denied' })
  })

  it('aborted: vor dem Umzug abgebrochen', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    expect(await stays(target, path, place, { signal: AbortSignal.abort() })).toEqual({ reason: 'aborted' })
  })

  it('failed: eine Ausnahme von innen', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.planData.mockRejectedValue(new Error('Platte'))
    expect(await stays(target, path, place)).toEqual({ reason: 'failed' })
  })

  describe('beim Kopieren auf ein anderes Laufwerk', () => {
    it('nennt in der alten Kopie den neuen Ordner, bevor die Daten umziehen: Ein Absturz verliert sie dann nicht', async () => {
      const target = deletionIn(root, otherDrive())
      const path = await target.sandbox()
      const seen: unknown[] = []
      target.forget.mockImplementation(async () => {
        const aside = (await readdir(root)).find((name) => /^\.loeschen-\w+$/.test(name)) ?? ''
        const text = await readFile(join(root, aside, '.minimap', 'sandbox.json'), 'utf8')
        seen.push(parseSandboxMarker(text)?.movedTo)
        return true
      })
      expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: [] })
      expect(seen).toEqual([join(place, basename(path))])
    })

    const last = 'w.txt'

    it('aborted: mittendrin abgebrochen, die Quelle ist vollständig, die Kopie weg', async () => {
      const stop = new AbortController()
      const target = deletionIn(root, otherDrive(copying(async () => stop.abort())))
      const path = await target.sandbox()
      expect(await stays(target, path, place, { signal: stop.signal })).toEqual({ reason: 'aborted' })
    })

    it.each([
      ['ENOSPC', 'no-space'],
      ['EACCES', 'denied'],
      ['EBUSY', 'busy'],
      ['EIO', 'failed']
    ])('nennt %s bei der letzten Datei %s', async (code, reason) => {
      const step = (from: string) => (from.endsWith(last) ? Promise.reject(failing(code)) : Promise.resolve())
      const target = deletionIn(root, otherDrive(copying(step)))
      expect(await stays(target, await target.sandbox(), place)).toEqual({ reason })
    })

    it('failed: Die Kopie stimmt nicht mit der Quelle überein', async () => {
      const step = async (from: string, to: string) => (from.endsWith(last) ? writeFile(to, 'x') : undefined)
      const target = deletionIn(root, otherDrive(copying(step)))
      expect(await stays(target, await target.sandbox(), place)).toEqual({ reason: 'failed' })
    })

    it('foreign-writer: Während des Kopierens beginnt dort jemand', async () => {
      const step = async () => void (target.work.agents = [agent(path)])
      const target: ReturnType<typeof deletionIn> = deletionIn(root, otherDrive(copying(step)))
      const path = await target.sandbox()
      expect(await stays(target, path, place)).toEqual({ reason: 'foreign-writer' })
    })

    it('busy: Ein Programm hält die Quelle, wenn sie weichen soll; die fertige Kopie geht wieder weg', async () => {
      const move = async (from: string, to: string) => {
        if (basename(to).startsWith('.loeschen-')) throw failing('EBUSY')
        await twoDrives(from, to)
      }
      const target = deletionIn(root, { folders: { move: sandboxFolders(move, noWait).move } })
      expect(await stays(target, await target.sandbox(), place)).toEqual({ reason: 'busy' })
    })

    it('failed: Die Quelle ändert sich nach der Prüfung; sie steht wieder da, mit der Änderung', async () => {
      const move = async (from: string, to: string) => {
        if (basename(to).startsWith('.loeschen-') && !to.endsWith('.worktrees'))
          await appendFile(join(from, 'inhalt.txt'), ' spät')
        await twoDrives(from, to)
      }
      const target = deletionIn(root, { folders: { move: sandboxFolders(move, noWait).move } })
      const path = await target.sandbox()
      expect(await target.keeping.move(path, place, options())).toEqual({ reason: 'failed' })
      expect(await readFile(join(path, 'inhalt.txt'), 'utf8')).toBe('x spät')
      expect((await readdir(root)).sort()).toEqual([basename(path), `${basename(path)}.worktrees`])
      expect(await readdir(place)).toEqual([])
      expect(await target.sandboxes.markerOf(path)).toBeDefined()
      expect(target.forget).not.toHaveBeenCalled()
    })
  })
})

describe('Was nach dem Umzug liegen bleiben kann', () => {
  it('nennt die alte Kopie, wenn sie nicht ganz weggeht; das Aufräumen vollendet es', async () => {
    const real = sandboxFolders()
    const discard = vi.fn(real.discard)
    const stuck: SandboxFolders['discard'] = async (folder, how) =>
      basename(folder).startsWith('.loeschen-') ? { reason: 'locked' } : real.discard(folder, how)
    const target = deletionIn(root, otherDrive({ discard }))
    const path = await target.sandbox()
    discard.mockImplementation(stuck)
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: ['source'] })
    expect((await readdir(root)).every((name) => name.startsWith('.loeschen-'))).toBe(true)
    discard.mockImplementation(real.discard)
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ remaining: [] })
    expect(await readdir(root)).toEqual([])
    expect(await readFile(join(place, basename(path), 'inhalt.txt'), 'utf8')).toBe('x')
  })

  it('räumt eine alte Kopie nie weg, in die noch jemand schrieb und die nicht zurück kann', async () => {
    const move = async (from: string, to: string) => {
      if (basename(from).startsWith('.loeschen-')) throw failing('EBUSY')
      if (basename(to) === '.loeschen-abc23a') await appendFile(join(from, 'inhalt.txt'), ' spät')
      await twoDrives(from, to)
    }
    const target = deletionIn(root, { folders: { move: sandboxFolders(move, noWait).move } })
    const path = await target.sandbox()
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: ['source'] })
    expect(await target.finishRemainders({ signal: never() })).toMatchObject({ remaining: ['.loeschen-abc23a'] })
    expect(await readFile(join(root, '.loeschen-abc23a', 'inhalt.txt'), 'utf8')).toBe('x spät')
    expect(await readFile(join(place, basename(path), 'inhalt.txt'), 'utf8')).toBe('x')
  })

  it('nennt die Worktrees, wenn weder sie noch der Weg zurück gehen, und verbindet sie am alten Ort', async () => {
    let first = true
    const move = async (from: string, to: string) => {
      if (!first) throw failing('EBUSY')
      first = false
      await rename(from, to)
    }
    const target = deletionIn(root, { folders: { move: sandboxFolders(move, noWait).move } })
    const path = await target.sandbox()
    const ast = join(`${path}.worktrees`, 'ast')
    await mkdir(join(path, '.git', 'worktrees', 'ast'), { recursive: true })
    await writeFile(join(path, '.git', 'worktrees', 'ast', 'gitdir'), join(ast, '.git'))
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: ['worktrees'] })
    expect(await readFile(join(ast, 'w.txt'), 'utf8')).toBe('w')
    expect(target.git.repairs).toEqual([{ folder: join(place, basename(path)), worktrees: [ast] }])
  })
})

describe('Nebeneinander', () => {
  it('löscht nicht, was gerade umzieht, und räumt dessen Quelle nicht als Rest weg', async () => {
    const results: unknown[] = []
    const step = async () => {
      if (results.length) return
      results.push(await target.removeUnchanged(path, never()))
      results.push(await target.keeping.move(path, place, options()))
    }
    const target: ReturnType<typeof deletionIn> = deletionIn(root, otherDrive(copying(step)))
    const path = await target.sandbox()
    expect(await target.keeping.move(path, place, options())).toMatchObject({ kept: true, gaps: [] })
    expect(results).toEqual([{ reason: 'busy' }, { reason: 'busy' }])
  })
})

describe('Ort wählen', () => {
  it('ändert bei Abbruch nichts', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    const before = await snapshot(temp)
    expect(await target.keeping.choosePlace(path, null)).toEqual({ cancelled: true })
    expect(target.chooseFolder).toHaveBeenCalledExactlyOnceWith(null)
    expect(await snapshot(temp)).toEqual(before)
    expect(target.planData).not.toHaveBeenCalled()
  })

  it('nennt den gewählten Ort ohne Verweise', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    await symlink(place, at('verweis'), 'junction')
    target.chooseFolder.mockResolvedValue(at('verweis'))
    expect(await target.keeping.choosePlace(path, null)).toEqual({ place })
  })

  it('nennt einen unbrauchbaren Ort gleich bei der Wahl und fragt nicht zu etwas, das keine Sandbox ist', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.chooseFolder.mockResolvedValue(root)
    expect(await target.keeping.choosePlace(path, null)).toEqual({ reason: 'invalid-place' })
    target.chooseFolder.mockResolvedValue(place)
    expect(await target.keeping.choosePlace(path, null)).toEqual({ place })
    target.chooseFolder.mockClear()
    expect(await target.keeping.choosePlace(at('projekte'), null)).toEqual({ reason: 'outside-root' })
    expect(target.chooseFolder).not.toHaveBeenCalled()
    target.chooseFolder.mockRejectedValue(new Error('Dialog'))
    expect(await target.keeping.choosePlace(path, null)).toEqual({ reason: 'failed' })
  })
})
