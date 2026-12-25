// sandbox-projekt/06: Aufräumen beim Start mit echten Ordnern in einem Temp-Ordner; Sessions und Git sind Attrappen.
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { instanceLock } from '@src/main/adapters/app-data/instance-lock'
import { sandboxFolders } from '@src/main/adapters/node-files/sandbox-folders'
import type { WindowConnection } from '@src/main/ports/connection'
import type { SandboxFolders } from '@src/main/ports/sandbox-folders'
import { createSandboxOrphans } from '@src/main/sandbox'
import type { AbsolutePath } from '@src/shared/brands'
import type { SandboxChangesReply } from '@src/shared/sandbox/changes'
import { pathPlatformFor } from '@src/shared/path-containment'
import { parseSandboxMarker, withNotDeleted } from '@src/shared/sandbox/marker'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { SANDBOX_MARKER_PATH } from '@src/shared/sandbox/marker'
import { agent, changed, deletionIn, marked, tempPlace } from './deletion.testutil'

const page = {} as WindowConnection
let temp: string
let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => {
  ;({ temp, root, clean } = await tempPlace())
})
afterEach(() => clean())

function setup(lock: { acquire(): boolean } = { acquire: () => true }, folders: Partial<SandboxFolders> = {}) {
  const target = deletionIn(root, { folders })
  /** Die Änderungen je Ordnername; ohne Angabe unverändert. */
  const changes = new Map<string, SandboxChangesReply>()
  const seen: string[] = []
  const onChanged = vi.fn(
    () =>
      void seen.push(
        orphans
          .list()
          .map(({ path }) => basename(path))
          .join()
      )
  )
  const all = vi.fn(target.all)
  const orphans = createSandboxOrphans({
    all,
    platform: pathPlatformFor(process.platform),
    markerOf: target.sandboxes.markerOf,
    changesOf: async (path) => changes.get(basename(path)) ?? changed(0),
    deletion: target,
    keeping: target.keeping,
    lock,
    changed: onChanged,
    log: target.log
  })
  /** Wartet das Aufräumen ab, ohne es zu beenden. */
  const tidied = async () => {
    orphans.start()
    await vi.waitFor(() => expect(target.log.error.mock.calls).toEqual([]))
    await settled()
  }
  let finished = false
  const finish = target.finishRemainders
  const settled = () => vi.waitFor(() => expect(finished).toBe(true), { timeout: 10_000 })
  target.finishRemainders = async (options) => {
    const report = await finish(options)
    finished = true
    return report
  }
  const names = () => orphans.list().map(({ path }) => basename(path))
  return { ...target, all, orphans, changes, onChanged, seen, tidied, settled, names }
}

const box = (id: string, profile?: string) => marked(join(root, `sandbox-${id}`), id, profile)
const markerOf = async (path: string) => parseSandboxMarker(await readFile(join(path, SANDBOX_MARKER_PATH), 'utf8'))

describe('beim Start', () => {
  it('löscht unveränderte und Reste still, geänderte und unbekannte sind verwaist', async () => {
    const target = setup()
    await box('abc234')
    await box('abc235')
    await box('abc236')
    await marked(join(root, '.loeschen-abc237'), 'abc237')
    await mkdir(join(root, '.anlegen-abc238', 'sandbox-abc238'), { recursive: true })
    target.changes.set('sandbox-abc235', changed(2)).set('sandbox-abc236', { reason: 'unknown' })
    await target.tidied()
    expect((await readdir(root)).sort()).toEqual(['sandbox-abc235', 'sandbox-abc236'])
    expect(target.names().sort()).toEqual(['sandbox-abc235', 'sandbox-abc236'])
    expect(target.orphans.list()[0]).toMatchObject({ name: expect.stringMatching(/^Sandbox · /) })
    expect(target.orphans.list()[0]).not.toHaveProperty('notDeleted')
  })

  it('löscht nur, was beim Löschen noch unverändert ist: Eine Änderung dazwischen macht sie verwaist', async () => {
    const target = setup()
    await box('abc234')
    target.work.changes = async () => changed(1)
    await target.tidied()
    expect(target.names()).toEqual(['sandbox-abc234'])
  })

  it('zeigt gleich als verwaist, was aus einem abgestürzten Löschen zurückkommt', async () => {
    const target = setup()
    await marked(join(root, '.loeschen-abc234'), 'abc234')
    target.work.changes = async () => changed(1)
    await target.tidied()
    await vi.waitFor(() => expect(target.names()).toEqual(['sandbox-abc234']))
    expect(target.seen).toEqual(['sandbox-abc234'])
    expect(await readdir(root)).toEqual(['sandbox-abc234'])
  })

  it('zeigt als verwaist, was ein stilles Löschen nicht zurücklegen konnte, sobald es geht', async () => {
    const { move } = sandboxFolders(undefined, async () => {})
    const held = setup(undefined, {
      move: async (...given) => (basename(given[0]).startsWith('.loeschen-') ? { reason: 'locked' } : move(...given))
    })
    const path = await box('abc234')
    held.work.changes = async (_path, aside) => changed(aside ? 1 : 0)
    held.orphans.start()
    await held.settled()
    expect(await readdir(root)).toEqual(['.loeschen-abc234'])
    expect(held.names()).toEqual([])
    const next = setup()
    next.work.changes = async () => changed(1)
    await next.tidied()
    await vi.waitFor(() => expect(next.names()).toEqual(['sandbox-abc234']))
    expect(await readFile(join(path, 'inhalt.txt'), 'utf8')).toBe('x')
  })

  it('lässt die Sandboxes und Reste eines anderen Profils liegen', async () => {
    const target = setup()
    await box('abc234', 'anderes')
    await marked(join(root, '.loeschen-abc235'), 'abc235', 'anderes')
    await target.tidied()
    expect((await readdir(root)).sort()).toEqual(['.loeschen-abc235', 'sandbox-abc234'])
    expect(target.names()).toEqual([])
  })

  it('fasst nichts an, solange eine andere Instanz die Sperre hält', async () => {
    const file = join(temp, 'sandboxes.lock')
    const other = instanceLock(file)
    const mine = instanceLock(file)
    try {
      expect(other.acquire()).toBe(true)
      const target = setup(mine)
      await box('abc234')
      await marked(join(root, '.loeschen-abc235'), 'abc235')
      target.orphans.start()
      // Ohne die Sperre endet das Aufräumen, bevor es zum ersten Mal wartet.
      expect(target.all).not.toHaveBeenCalled()
      expect((await readdir(root)).sort()).toEqual(['.loeschen-abc235', 'sandbox-abc234'])
      expect(target.onChanged).not.toHaveBeenCalled()
    } finally {
      other.dispose()
      mine.dispose()
    }
  })

  it('heißt nach einem gescheiterten Löschen „Nicht gelöscht“, auch mit einem fremden Schreiber', async () => {
    const target = setup()
    const noted = await box('abc234')
    await environmentFiles.update(noted, SANDBOX_MARKER_PATH, (text) => withNotDeleted(text, { reason: 'busy', at: 1 }))
    target.changes.set('sandbox-abc234', changed(1))
    const written = await box('abc235')
    target.work.agents = [agent(written)]
    await target.tidied()
    const reasons = Object.fromEntries(target.orphans.list().map(({ path, notDeleted }) => [path, notDeleted]))
    expect(reasons).toEqual({ [noted]: 'busy', [written]: 'foreign-writer' })
    expect(await target.orphans.withForeignWriter()).toEqual([written])
    expect(await target.orphans.remove(written)).toEqual({ reason: 'foreign-writer' })
    expect(existsSync(written)).toBe(true)
  })

  it('hört mit der App auf und notiert dabei kein gescheitertes Löschen', async () => {
    const target = setup()
    const path = await box('abc234')
    let ended: Promise<void> | void = undefined
    target.planData.mockImplementationOnce(async () => {
      ended = cleanup.shutdown()
      return target.forget
    })
    const cleanup = target.orphans.start()
    await vi.waitFor(() => expect(ended).toBeDefined(), 5_000)
    await ended
    expect(existsSync(path)).toBe(true)
    expect((await markerOf(path))?.notDeleted).toBeUndefined()
    expect(target.onChanged).not.toHaveBeenCalled()
  })

  it('schreibt einen Fehler nur ins Protokoll', async () => {
    const target = setup({
      acquire: () => {
        throw new Error('kaputt')
      }
    })
    expect(target.orphans.start().shutdown()).toBeUndefined()
    await vi.waitFor(() => expect(target.log.error).toHaveBeenCalledWith('sandbox.tidy', expect.any(Error)))
  })
})

describe('was dieser Lauf benutzt', () => {
  it('lässt eine Sandbox und ihren halben Ordner in Ruhe, die dieser Lauf anlegt', async () => {
    const target = setup()
    await box('abc234')
    await mkdir(join(root, '.anlegen-abc235'))
    target.orphans.creating('abc234')
    target.orphans.creating('abc235')
    await target.tidied()
    expect((await readdir(root)).sort()).toEqual(['.anlegen-abc235', 'sandbox-abc234'])
    expect(target.names()).toEqual([])
  })

  it('gibt das stille Löschen auf, wenn der Nutzer sie öffnet: Sie bleibt und ist nicht verwaist', async () => {
    const target = setup()
    const path = await box('abc234')
    let claimed: Promise<void> | undefined
    target.planData.mockImplementationOnce(async () => {
      claimed = target.orphans.claim(path)
      return target.forget
    })
    await target.tidied()
    await claimed
    expect(await readdir(path)).toContain('inhalt.txt')
    expect((await markerOf(path))?.notDeleted).toBeUndefined()
    expect(target.names()).toEqual([])
  })

  it('wartet beim Öffnen, bis ein Löschen feststeht, das sich nicht mehr aufhalten lässt', async () => {
    const target = setup()
    const path = await box('abc234')
    let there: Promise<boolean> | undefined
    target.forget.mockImplementationOnce(async () => {
      there = target.orphans.claim(path).then(() => existsSync(path))
      await new Promise((resolve) => setTimeout(resolve, 20))
      return true
    })
    await target.tidied()
    expect(await there).toBe(false)
    expect(target.forget).toHaveBeenCalled()
  })

  describe.each([
    ['ein Ordner darin', (path: string) => join(path, 'src', 'app')],
    ['einer ihrer Worktrees', (path: string) => join(`${path}.worktrees`, 'zweig')]
  ])('auch über einen Teil von ihr: %s', (_name, part) => {
    const partOf = (path: string) => part(path) as AbsolutePath

    it('lässt das Aufräumen sie in Ruhe und nimmt sie aus den verwaisten', async () => {
      const target = setup()
      const early = await box('abc234')
      const late = await box('abc235')
      target.changes.set('sandbox-abc235', changed(1))
      await target.orphans.claim(partOf(early))
      await target.tidied()
      expect(existsSync(early)).toBe(true)
      expect(target.names()).toEqual(['sandbox-abc235'])
      await target.orphans.claim(partOf(late))
      expect(target.names()).toEqual([])
    })

    it('gibt das stille Löschen auf', async () => {
      const target = setup()
      const path = await box('abc234')
      target.planData.mockImplementationOnce(async () => {
        void target.orphans.claim(partOf(path))
        return target.forget
      })
      await target.tidied()
      expect(await readdir(path)).toContain('inhalt.txt')
      expect(target.names()).toEqual([])
    })

    it('wartet, bis ein Löschen feststeht', async () => {
      const target = setup()
      const path = await box('abc234')
      const order: string[] = []
      let claimed: Promise<unknown> | undefined
      target.forget.mockImplementationOnce(async () => {
        claimed = target.orphans.claim(partOf(path)).then(() => order.push('offen'))
        await new Promise((resolve) => setImmediate(resolve))
        order.push('gelöscht')
        return true
      })
      await target.tidied()
      await claimed
      expect(order).toEqual(['gelöscht', 'offen'])
    })
  })

  it('verwechselt sie nicht mit einem Nachbarn, dessen Name gleich beginnt', async () => {
    const target = setup()
    const path = await box('abc234')
    await target.orphans.claim(`${path}x` as AbsolutePath)
    await target.tidied()
    expect(existsSync(path)).toBe(false)
  })

  it('nimmt eine geöffnete aus den verwaisten', async () => {
    const target = setup()
    const path = await box('abc234')
    target.changes.set('sandbox-abc234', changed(1))
    await target.tidied()
    await target.orphans.claim(path)
    expect(target.seen).toEqual(['sandbox-abc234', ''])
    expect(await target.orphans.remove(path)).toEqual({ reason: 'not-sandbox' })
    expect(await target.orphans.keep(path, page)).toEqual({ reason: 'not-sandbox' })
    expect(existsSync(path)).toBe(true)
  })
})

describe('Behalten und Löschen', () => {
  async function orphaned() {
    const target = setup()
    const path = await box('abc234')
    target.changes.set('sandbox-abc234', changed(1))
    target.work.changes = async () => changed(1)
    await target.tidied()
    target.onChanged.mockClear()
    return { ...target, path }
  }

  it('löscht sie nach der Zustimmung trotz Änderungen und meldet die neue Liste', async () => {
    const target = await orphaned()
    expect(await target.orphans.remove(target.path)).toEqual({ deleted: true, remainder: false })
    expect(await readdir(root)).toEqual([])
    expect(target.names()).toEqual([])
    expect(target.onChanged).toHaveBeenCalledOnce()
  })

  it('verschiebt sie an den gewählten Ort; Abbrechen ändert nichts', async () => {
    const target = await orphaned()
    expect(await target.orphans.keep(target.path, page)).toEqual({ cancelled: true })
    expect(target.names()).toEqual(['sandbox-abc234'])
    const place = join(temp, 'ort')
    await mkdir(place)
    target.chooseFolder.mockResolvedValueOnce(place)
    expect(await target.orphans.keep(target.path, page)).toMatchObject({
      kept: true,
      path: join(place, 'sandbox-abc234')
    })
    expect(target.chooseFolder).toHaveBeenLastCalledWith(page)
    expect(target.names()).toEqual([])
    expect(target.onChanged).toHaveBeenCalledOnce()
  })

  it('verschiebt sie nicht, wenn sie während der Wahl des Orts aufgeht', async () => {
    const target = await orphaned()
    target.chooseFolder.mockImplementationOnce(async () => {
      await target.orphans.claim(target.path)
      return temp
    })
    expect(await target.orphans.keep(target.path, page)).toEqual({ reason: 'running' })
    expect(existsSync(target.path)).toBe(true)
  })

  it('nimmt nur, was das Aufräumen selbst gefunden hat', async () => {
    const target = await orphaned()
    const other = await box('abc235')
    expect(await target.orphans.remove(other)).toEqual({ reason: 'not-sandbox' })
    expect(await target.orphans.withForeignWriter()).toEqual([])
    expect(existsSync(other)).toBe(true)
  })
})
