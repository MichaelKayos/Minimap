// sandbox-projekt/09: was beim Beenden mit den Sandboxes geschieht. Ordner echt in einem Temp-Ordner, Fenster und
// Arbeit als Attrappen.
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSandboxesAtQuit, createSandboxOrphans } from '@src/main/sandbox'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { cwdMatches, pathPlatformFor } from '@src/shared/path-containment'
import type { QuitSandboxChoice } from '@src/shared/sandbox/quitting'
import { session } from '@tests/unit/builders'
import { agent, changed, deletionIn, snapshot, tempPlace } from './deletion.testutil'

let root: AbsolutePath
let temp: string
let clean: () => Promise<void>
beforeEach(async () => ({ root, temp, clean } = await tempPlace()))
afterEach(() => clean())

function setup(limits = { lookMs: 5_000, removeMs: 5_000 }) {
  const target = deletionIn(root)
  const calls: string[] = []
  const state = { present: true, restarting: false, closes: true, orphans: [] as AbsolutePath[], elsewhere: '' }
  const refused = vi.fn(async (_name: string, _reason: string) => {})
  const quitting = createSandboxesAtQuit({
    all: () => all(),
    changesOf: (path) => changesOf(path),
    workOf: target.workOf,
    deletion: target,
    insideOf: async (path) => (folder) =>
      [path, `${path}.worktrees`, ...(state.elsewhere ? [state.elsewhere] : [])].some((one) =>
        cwdMatches(one, folder, pathPlatformFor(process.platform))
      ),
    closeIdle: (path) => target.workers.closeIdle([path]),
    keeping: {
      choosePlace: target.keeping.choosePlace,
      move: (...given) => (calls.push('verschieben'), target.keeping.move(...given))
    },
    platform: pathPlatformFor(process.platform),
    present: () => state.present,
    isOrphan: (path) => state.orphans.includes(path),
    restarting: () => state.restarting,
    closeWindows: async () => (calls.push('fenster'), state.closes),
    refused,
    showMoving: (names) => void calls.push(`zeigt ${names.length}`),
    moved: () => void calls.push('liste'),
    limits
  })
  let all = target.all
  let changesOf = (path: AbsolutePath) => target.work.changes(path)
  const answer = async (choices: Record<string, QuitSandboxChoice>) =>
    quitting.choosePlaces(
      Object.entries(choices).map(([id, choice]) => ({ id, choice })),
      null
    )
  const look = async (running: Parameters<Awaited<ReturnType<typeof quitting.look>>>[0] = []) =>
    (await quitting.look())(running)
  return {
    ...target,
    state,
    calls,
    refused,
    quitting,
    look,
    answer,
    listWith: (list: typeof all) => (all = list),
    countWith: (count: typeof changesOf) => (changesOf = count)
  }
}
const idOf = (path: string) => path.slice(-6)
const change = (target: ReturnType<typeof setup>) => (target.work.changes = async () => changed(3))

describe('Welche Sandboxes in der Rückfrage stehen', () => {
  it('keine ohne Änderungen und ohne laufende Arbeit, auch bei offenem Fenster', async () => {
    const target = setup()
    await target.sandbox()
    target.work.open = true
    expect(await target.look()).toEqual({ rows: [], outside: [] })
  })

  it('jede mit Änderungen, unbekanntem Stand oder eigener Arbeit, mit Zahlen; Worktrees getrennt', async () => {
    const target = setup()
    const [one, two, three] = [await target.sandbox(), await target.sandbox(), await target.sandbox()]
    target.countWith(async (path) =>
      path === one
        ? { commits: 1, stashes: 0, files: 2, drafts: 0, worktrees: 1, total: 4 }
        : path === two
          ? { reason: 'unknown' }
          : changed(0)
    )
    target.work.started.add('aaaa1111')
    target.work.agents = [agent(three)]
    const { rows } = await target.look()
    const nothing = { name: expect.stringMatching(/^Sandbox · /), sessions: 0, terminals: 0, stays: false }
    expect(rows).toEqual([
      { ...nothing, id: idOf(one), changes: 3, worktrees: 1 },
      { ...nothing, id: idOf(two), changes: null, worktrees: 0 },
      { ...nothing, id: idOf(three), changes: 0, worktrees: 0, sessions: 1 }
    ])
  })

  it('keine verwaiste: Sie wartet auf der Startseite und bleibt beim Beenden liegen', async () => {
    const target = setup()
    const path = await target.sandbox()
    change(target)
    target.state.orphans = [path]
    expect((await target.look()).rows).toEqual([])
    await target.answer({ [idOf(path)]: 'remove' })
    target.quitting.confirm()
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
  })

  it('nennt eine mit fremdem Schreiber ohne Wahl und entscheidet nicht über ihre Session', async () => {
    const target = setup()
    const path = await target.sandbox()
    target.work.agents = [agent(path)]
    const foreign = session({ id: 'a', cwd: path })
    expect(await target.look([foreign])).toEqual({
      rows: [expect.objectContaining({ id: idOf(path), stays: true })],
      outside: [foreign]
    })
  })

  it('rechnet eine Session in einem Worktree, der anderswo liegt, zur Zeile ihrer Sandbox', async () => {
    const target = setup()
    await target.sandbox()
    change(target)
    target.state.elsewhere = join(temp, 'anderswo')
    const there = session({ id: 'a', cwd: join(temp, 'anderswo', 'src') })
    expect(await target.look([there])).toEqual({ rows: [expect.objectContaining({ sessions: 1 })], outside: [] })
  })

  it('was nach der Zeitgrenze nicht feststeht, gilt als geändert, und die Session darin gehört trotzdem zur Zeile', async () => {
    const target = setup({ lookMs: 1_000, removeMs: 5_000 })
    const path = await target.sandbox()
    target.countWith(() => new Promise(() => {}))
    vi.spyOn(target.guard, 'reachOf').mockReturnValue(new Promise(() => {}))
    const [inside, other] = [session({ id: 'a', cwd: join(path, 'src') }), session({ id: 'b', cwd: temp })]
    expect(await target.look([inside, other])).toEqual({
      rows: [expect.objectContaining({ changes: null, sessions: 1, stays: false })],
      outside: [other]
    })
  })

  it('beim Neustart für Erweiterungen fragt nichts und geht nichts', async () => {
    const target = setup()
    const path = await target.sandbox()
    change(target)
    target.state.restarting = true
    expect(await target.look()).toEqual({ rows: [], outside: [] })
    expect(target.quitting.mayAsk()).toBe(false)
    expect(target.quitting.shutdown()).toBeUndefined()
    expect(existsSync(path)).toBe(true)
  })
})

describe('Löschen in den Schritten des Beendens', () => {
  it('löscht Unverändertes ohne Frage, samt einem freien Chat darin; Geändertes bleibt', async () => {
    const target = setup()
    const paths = [await target.sandbox(), await target.sandbox()]
    target.work.idle = true
    await target.quitting.shutdown()
    expect(paths.map(existsSync)).toEqual([false, false])
    const edited = await target.sandbox()
    change(target)
    await target.quitting.shutdown()
    expect(existsSync(edited)).toBe(true)
  })

  it('stoppt ohne Zustimmung keine Session: Ihre Sandbox bleibt', async () => {
    const target = setup()
    const path = await target.sandbox()
    target.work.started.add('aaaa1111')
    target.work.agents = [agent(path)]
    await target.quitting.shutdown()
    expect(target.work.stopped).toEqual([])
    expect(existsSync(path)).toBe(true)
  })

  it('ohne Zusage bleibt, wo bei der Frage noch Eigenes lief, auch wenn es bis zum Schritt geendet hat', async () => {
    const target = setup()
    const path = await target.sandbox()
    target.work.started.add('aaaa1111')
    target.work.agents = [agent(path)]
    expect((await target.look()).rows).toHaveLength(1)
    // Der Dialog des Systems antwortet ohne Wahl je Sandbox.
    expect(await target.quitting.choosePlaces(undefined, null)).toBe(true)
    target.quitting.confirm()
    target.work.agents = []
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
  })

  it('löscht nichts ohne Zusage, wenn nicht einmal die Liste rechtzeitig kam', async () => {
    const target = setup({ lookMs: 20, removeMs: 5_000 })
    const path = await target.sandbox()
    target.listWith(() => new Promise(() => {}))
    expect((await target.look()).rows).toEqual([])
    target.listWith(target.all)
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
  })

  it('löscht Geändertes und stoppt Eigenes erst nach Zustimmung und Beschluss', async () => {
    const target = setup()
    const path = await target.sandbox()
    change(target)
    target.work.started.add('aaaa1111')
    target.work.agents = [agent(path)]
    await target.look()
    expect(await target.answer({ [idOf(path)]: 'remove' })).toBe(true)
    expect(target.work.stopped).toEqual([])
    // Noch nicht beschlossen, etwa weil die Sitzung endet, während danach noch etwas gefragt wird.
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
    target.quitting.confirm()
    await target.quitting.shutdown()
    expect(target.work.stopped).toHaveLength(1)
    expect(existsSync(path)).toBe(false)
  })

  it.each<[string, (id: string) => { id: string; choice: QuitSandboxChoice }[] | undefined]>([
    ['ohne Antwort (System fragte oder niemand)', () => undefined],
    ['mit leerer Antwort', () => []],
    ['mit einer anderen Kennung', () => [{ id: 'zzz999', choice: 'remove' }]],
    [
      'mit zwei Antworten zu derselben',
      (id) => [
        { id, choice: 'remove' },
        { id, choice: 'keep' }
      ]
    ]
  ])('eine geänderte Sandbox ist noch da: %s', async (_name, answers) => {
    const target = setup()
    const path = await target.sandbox()
    change(target)
    await target.look()
    expect(await target.quitting.choosePlaces(answers(idOf(path)), null)).toBe(true)
    target.quitting.confirm()
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
    expect(target.chooseFolder).not.toHaveBeenCalled()
  })

  it('eine Zustimmung zu einer bleibenden gilt nicht, auch wenn der fremde Schreiber inzwischen fertig ist', async () => {
    const target = setup()
    const path = await target.sandbox()
    target.work.agents = [agent(path)]
    await target.look()
    await target.answer({ [idOf(path)]: 'remove' })
    target.quitting.confirm()
    target.work.agents = []
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
  })

  it('nach dem nächsten Start heißt die mit fremdem Schreiber „Nicht gelöscht“, eine unbeantwortete „Verwaist“', async () => {
    const target = setup()
    const [foreign, open] = [await target.sandbox(), await target.sandbox()]
    change(target)
    target.work.agents = [agent(foreign)]
    expect((await target.look()).rows.map(({ stays }) => stays)).toEqual([true, false])
    // Solange das Beenden nicht geschieht, steht nichts in der Markierung.
    expect((await target.sandboxes.markerOf(foreign))?.notDeleted).toBeUndefined()
    await target.quitting.choosePlaces(undefined, null)
    target.quitting.confirm()
    await target.quitting.shutdown()

    const next = deletionIn(root)
    next.work.changes = async () => changed(3)
    const orphans = createSandboxOrphans({
      ...{ all: next.all, markerOf: next.sandboxes.markerOf, deletion: next, keeping: next.keeping, log: next.log },
      changesOf: async () => changed(3),
      platform: pathPlatformFor(process.platform),
      lock: { acquire: () => true },
      changed: () => {}
    })
    orphans.start()
    await vi.waitFor(() => expect(orphans.list()).toHaveLength(2))
    const noted = Object.fromEntries(orphans.list().map(({ path, notDeleted }) => [path, notDeleted]))
    expect(noted).toEqual({ [foreign]: 'foreign-writer', [open]: undefined })
  })

  it('nach einem abgebrochenen Beenden gilt keine Zustimmung mehr', async () => {
    const target = setup()
    const path = await target.sandbox()
    change(target)
    await target.look()
    await target.answer({ [idOf(path)]: 'remove' })
    target.quitting.confirm()
    target.quitting.withdraw()
    target.quitting.confirm()
    await target.quitting.shutdown()
    expect(existsSync(path)).toBe(true)
  })

  it('ohne Sandbox hält der Schritt das Beenden nicht an', () => {
    const target = setup()
    target.state.present = false
    expect(target.quitting.shutdown()).toBeUndefined()
    expect(target.quitting.mayAsk()).toBe(false)
  })
})

describe('Behalten beim Beenden', () => {
  async function chosen(target: ReturnType<typeof setup>, count = 1) {
    const place = join(temp, 'projekte')
    await mkdir(place, { recursive: true })
    const paths: AbsolutePath[] = []
    for (let n = 0; n < count; n++) paths.push(await target.sandbox())
    change(target)
    target.chooseFolder.mockResolvedValue(place)
    await target.look()
    const placed = await target.answer(Object.fromEntries(paths.map((path) => [idOf(path), 'keep'])))
    return { place: absolutePath(place), paths, placed }
  }

  it('fragt nach dem Ort, schließt die Fenster, verschiebt mit Anzeige und führt die Liste nach', async () => {
    const target = setup()
    const { place, paths, placed } = await chosen(target, 2)
    expect(placed).toBe(true)
    expect(target.chooseFolder).toHaveBeenCalledTimes(2)
    expect(target.calls).toEqual([])
    expect(await target.quitting.moveKept(Symbol())).toBe(true)
    expect(target.calls).toEqual([
      'fenster',
      'zeigt 2',
      'verschieben',
      'liste',
      'zeigt 1',
      'verschieben',
      'liste',
      'zeigt 0'
    ])
    target.quitting.confirm()
    await target.quitting.shutdown()
    for (const path of paths) {
      expect(existsSync(path)).toBe(false)
      expect(existsSync(join(place, path.slice(root.length + 1), 'inhalt.txt'))).toBe(true)
    }
  })

  it('Abbrechen im Ordnerdialog bricht ab und ändert nichts, auch nicht für die schon gewählten', async () => {
    const target = setup()
    const paths = [await target.sandbox(), await target.sandbox()]
    change(target)
    await target.look()
    target.chooseFolder.mockResolvedValueOnce(temp).mockResolvedValueOnce(null)
    expect(await target.answer(Object.fromEntries(paths.map((path) => [idOf(path), 'keep'])))).toBe(false)
    expect(target.calls).toEqual([])
    expect(target.refused).not.toHaveBeenCalled()
    expect(paths.map(existsSync)).toEqual([true, true])
  })

  it('ein Ort, der nicht geht, bricht ab und nennt den Grund', async () => {
    const target = setup()
    const path = await target.sandbox()
    change(target)
    await target.look()
    target.chooseFolder.mockResolvedValue(root)
    expect(await target.answer({ [idOf(path)]: 'keep' })).toBe(false)
    expect(target.refused).toHaveBeenCalledWith(expect.stringMatching(/^Sandbox · /), 'invalid-place')
  })

  it('ein gescheitertes Verschieben bricht ab, die Sandbox bleibt, und die Anzeige ist weg, bevor der Grund kommt', async () => {
    const target = setup()
    const { paths } = await chosen(target)
    target.work.agents = [agent(paths[0])]
    target.refused.mockImplementation(async () => void target.calls.push('grund'))
    expect(await target.quitting.moveKept(Symbol())).toBe(false)
    expect(target.calls).toEqual(['fenster', 'zeigt 1', 'verschieben', 'zeigt 0', 'grund'])
    expect(target.refused).toHaveBeenCalledWith(expect.any(String), 'foreign-writer')
    expect(existsSync(paths[0]!)).toBe(true)
  })

  it('verschiebt nichts, wenn ein Fenster offen bleibt', async () => {
    const target = setup()
    await chosen(target)
    target.state.closes = false
    expect(await target.quitting.moveKept(Symbol())).toBe(false)
    expect(target.calls).toEqual(['fenster'])
    expect(target.refused).toHaveBeenCalledWith(expect.any(String), 'running')
  })

  it('„Abbrechen“ hält beim laufenden Verschieben an: Verschobene bleiben dort, alles andere bleibt, wie es war', async () => {
    const target = setup()
    const { paths, place } = await chosen(target, 2)
    const removed = await target.sandbox()
    await target.look()
    const [first, second] = paths as [AbsolutePath, AbsolutePath]
    await target.answer({ [idOf(first)]: 'keep', [idOf(second)]: 'keep', [idOf(removed)]: 'remove' })
    const before = await snapshot(second)
    // Beim zweiten Umzug, nachdem der erste fertig ist.
    target.planData.mockImplementationOnce(async () => target.forget)
    target.planData.mockImplementationOnce(async () => (target.quitting.stopMoving(), target.forget))
    expect(await target.quitting.moveKept(Symbol())).toBe(false)
    expect(target.calls.at(-1)).toBe('zeigt 0')
    expect(target.refused).not.toHaveBeenCalled()
    expect(existsSync(first)).toBe(false)
    expect(existsSync(join(place, first.slice(root.length + 1), 'inhalt.txt'))).toBe(true)
    expect(await snapshot(second)).toEqual(before)
    expect(existsSync(join(place, second.slice(root.length + 1)))).toBe(false)
    expect(existsSync(removed)).toBe(true)

    // Beim nächsten Beenden gilt der Abbruch nicht mehr.
    target.quitting.withdraw()
    await target.look()
    await target.answer({ [idOf(second)]: 'keep' })
    expect(await target.quitting.moveKept(Symbol())).toBe(true)
    expect(existsSync(second)).toBe(false)
  })

  it('„Abbrechen“ hält das Beenden auch dann auf, wenn das letzte Verschieben schon fertig wird', async () => {
    const target = setup()
    const { paths } = await chosen(target)
    target.forget.mockImplementationOnce(async () => (target.quitting.stopMoving(), true))
    expect(await target.quitting.moveKept(Symbol())).toBe(false)
    expect(target.refused).not.toHaveBeenCalled()
    expect(existsSync(paths[0]!)).toBe(false)
    expect(target.calls).toContain('liste')
  })

  it('das Ende der Sitzung bricht ein langsames Verschieben ab; die geänderte Sandbox ist noch da', async () => {
    const target = setup()
    const { paths } = await chosen(target)
    let release = () => {}
    let begun = () => {}
    const started = new Promise<void>((resolve) => (begun = resolve))
    target.planData.mockImplementationOnce(async () => {
      begun()
      await new Promise<void>((resolve) => (release = resolve))
      return target.forget
    })
    const moving = target.quitting.moveKept(Symbol())
    await started
    target.quitting.sessionEnds()
    const ended = target.quitting.shutdown()
    release()
    expect(await moving).toBe(false)
    target.quitting.confirm()
    await ended
    expect(target.refused).not.toHaveBeenCalled()
    expect(existsSync(paths[0]!)).toBe(true)
  })
})
