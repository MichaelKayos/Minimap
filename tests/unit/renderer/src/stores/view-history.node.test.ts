import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exactHistoryView, historyView, MAX_ENTRIES, type View } from '@src/renderer/src/frame/view-history'
import { setShares, single, split } from '@src/renderer/src/frame/layout'
import { useViewHistoryStore, type ViewHistoryHost } from '@src/renderer/src/stores/view-history'

const grid: View = { kind: 'grid' }
const features: View = { kind: 'features' }
const board: View = { kind: 'board', feature: 'f' }
const open = (path: string): View => ({ kind: 'open', layout: single('p1', { kind: 'file', path }) })

/** Eine Umgebung, die das Gezeigte selbst nachführt. */
function environment(overrides: Partial<ViewHistoryHost> = {}) {
  const state = { now: grid }
  const show = vi.fn(async (view: View): Promise<boolean> => {
    state.now = view
    return true
  })
  const host: ViewHistoryHost = { resolves: () => true, show, current: () => state.now, ...overrides }
  return { host, state, show }
}

beforeEach(() => setActivePinia(createPinia()))

describe('Verlauf der Ansichten im Fenster (app-rahmen/30)', () => {
  it('ohne Umgebung ist alles aus', async () => {
    const history = useViewHistoryStore()
    history.record(grid)
    history.record(features)
    expect(history.hasBack).toBe(false)
    await history.back()
  })

  it('Zurück zeigt die frühere Ansicht und zählt dabei nicht als neuer Wechsel; Vor kehrt zurück', async () => {
    const history = useViewHistoryStore()
    const { host, state, show } = environment()
    history.attach(host)
    history.record(grid)
    history.record(features)
    history.record(board)
    state.now = board

    await history.back()
    expect(show).toHaveBeenLastCalledWith(features)
    expect(history.hasForward).toBe(true)
    await history.back()
    expect(show).toHaveBeenLastCalledWith(grid)
    expect(history.hasBack).toBe(false)
    await history.forward()
    expect(show).toHaveBeenLastCalledWith(features)
    expect(history.hasForward).toBe(true)
  })

  it('was während des Wechsels sichtbar wird, kommt nicht in den Verlauf', async () => {
    const history = useViewHistoryStore()
    const { host, state, show } = environment()
    show.mockImplementation(async (view: View) => {
      history.record({ kind: 'archive' })
      state.now = view
      return true
    })
    history.attach(host)
    history.record(grid)
    history.record(features)
    state.now = features
    await history.back()
    expect(history.hasForward).toBe(true)
    await history.forward()
    expect(history.hasForward).toBe(false)
  })

  it('bricht der Wechsel ab, etwa bei „Abbrechen“ in der Rückfrage, bleibt der Verlauf, wie er war', async () => {
    const history = useViewHistoryStore()
    const { host, state, show } = environment()
    show.mockResolvedValue(false)
    history.attach(host)
    history.record(grid)
    history.record(features)
    state.now = features
    await history.back()
    expect(history.hasBack).toBe(true)
    expect(history.hasForward).toBe(false)
  })

  it('zeigt der Wechsel weniger, als der Eintrag hielt, merkt sich der Eintrag das; das „Vor“ bleibt (app-rahmen/44)', async () => {
    const history = useViewHistoryStore()
    const { host, state, show } = environment()
    show.mockImplementation(async () => {
      state.now = board
      return true
    })
    history.attach(host)
    history.record(grid)
    history.record(features)
    state.now = features
    await history.back()
    expect(history.hasBack).toBe(false)
    expect(history.hasForward).toBe(true)
    show.mockImplementation(async (view: View) => {
      state.now = view
      return true
    })
    await history.forward()
    expect(show).toHaveBeenLastCalledWith(features)
    await history.back()
    expect(show).toHaveBeenLastCalledWith(board)
  })

  it('Einträge, die es nicht mehr gibt, werden übersprungen', async () => {
    const history = useViewHistoryStore()
    const { host, state, show } = environment({ resolves: (view) => view.kind !== 'board' })
    history.attach(host)
    history.record(grid)
    history.record(board)
    history.record(features)
    state.now = features
    await history.back()
    expect(show).toHaveBeenLastCalledWith(grid)
  })

  it('beim Abmelden beginnt der Verlauf neu', () => {
    const history = useViewHistoryStore()
    const detach = history.attach(environment().host)
    history.record(grid)
    history.record(features)
    detach()
    expect(history.hasBack).toBe(false)
  })
})

describe('Vorlagen im Ansichtsverlauf', () => {
  it('merkt die echten Anteile vor und nach einem Vorlagenwechsel', async () => {
    const history = useViewHistoryStore()
    const { host, state, show } = environment()
    history.attach(host)
    const shape = split(single('p1'), 'p1', 'right', 'p2')
    const before: View = { kind: 'open', layout: setShares(shape, [], [25, 75]) }
    const after: View = { kind: 'open', layout: setShares(shape, [], [65, 35]) }
    history.record(historyView(before)!)
    state.now = after
    history.recordWorkspace(0, before, after)
    expect(history.hasBack).toBe(true)
    await history.back()
    expect(show).toHaveBeenLastCalledWith({ ...before, restoreShares: true })
    expect(history.hasForward).toBe(true)
    await history.forward()
    expect(show).toHaveBeenLastCalledWith({ ...after, restoreShares: true })
    expect(history.hasForward).toBe(false)
  })

  it('ein Workspace in einem neuen Tab beginnt dessen Verlauf; der des anderen Tabs bleibt (app-rahmen/96)', async () => {
    const history = useViewHistoryStore()
    const { host, show } = environment()
    history.attach(host)
    history.record(grid)
    history.record(features)
    history.recordWorkspace(1, undefined, board)
    expect(history.hasBack).toBe(false)
    expect(history.hasForward).toBe(false)
    await history.back()
    expect(show).not.toHaveBeenCalled()
    history.showTab(0)
    expect(history.hasBack).toBe(true)
  })

  it('ein Workspace in einem vorhandenen Tab geht in dessen Verlauf, kein anderer ändert sich', async () => {
    const history = useViewHistoryStore()
    const { host, show } = environment()
    history.attach(host)
    history.record(grid, 0)
    history.record(features, 0)
    history.record(open('a.md'), 1)
    history.recordWorkspace(1, open('a.md'), open('b.md'))
    await history.back()
    expect(show).toHaveBeenLastCalledWith(exactHistoryView(open('a.md')))
    history.showTab(0)
    await history.back()
    expect(show).toHaveBeenLastCalledWith(grid)
  })
})

it('ein während Zurück angewandter Workspace behält seinen eigenen Verlauf', async () => {
  const history = useViewHistoryStore()
  const { host, state, show } = environment()
  let answer!: (allowed: boolean) => void
  const pending = new Promise<boolean>((resolve) => {
    answer = resolve
  })
  show.mockReturnValueOnce(pending)
  history.attach(host)
  history.record(grid)
  history.record(features)
  state.now = features
  const returning = history.back()
  history.recordWorkspace(0, features, board)
  state.now = board
  answer(false)
  await returning

  await history.back()
  expect(show).toHaveBeenLastCalledWith(features)
})

it('das Anwenden aus der Übersicht fügt einen Schritt zur vorherigen Anordnung hinzu', async () => {
  const history = useViewHistoryStore()
  const { host, show } = environment()
  const before: View = { kind: 'open', layout: single('p1') }
  const after: View = { kind: 'open', layout: split(single('p1'), 'p1', 'right', 'p2') }
  history.attach(host)
  history.record(grid)
  history.recordWorkspace(0, before, after)

  await history.back()
  expect(show).toHaveBeenLastCalledWith({ ...before, restoreShares: true })
  expect(history.hasBack).toBe(false)
})

describe('ein Verlauf je Tab (app-rahmen/96)', () => {
  function twoTabs() {
    const history = useViewHistoryStore()
    const env = environment()
    history.attach(env.host)
    history.record(grid, 0)
    history.record(features, 0)
    history.record(board, 0)
    history.record(open('a.md'), 1)
    return { history, ...env }
  }

  it('ein neuer Tab beginnt mit seiner ersten Ansicht: Zurück ist dort aus, im anderen Tab nicht', () => {
    const { history } = twoTabs()
    expect(history.hasBack).toBe(false)
    history.showTab(0, board)
    expect(history.hasBack).toBe(true)
  })

  it('ein Wechsel des Tabs ist kein Schritt; Zurück und Vor gehen nur im vorderen', async () => {
    const { history, show, state } = twoTabs()
    history.showTab(0, board)
    history.showTab(1, open('a.md'))
    history.showTab(0, board)
    state.now = board
    await history.back()
    expect(show).toHaveBeenLastCalledWith(features)
    await history.back()
    expect(show).toHaveBeenLastCalledWith(grid)
    expect(history.hasBack).toBe(false)
    history.showTab(1, open('a.md'))
    expect(history.hasBack).toBe(false)
    expect(history.hasForward).toBe(false)
  })

  it('ein vorhandener Tab, der nach vorn kommt, bekommt keinen Eintrag; einer ohne Verlauf beginnt ihn', () => {
    const { history } = twoTabs()
    history.showTab(0, open('a.md'))
    history.showTab(0, open('a.md'))
    expect(history.hasBack).toBe(true)
    history.showTab(2, features)
    expect(history.hasBack).toBe(false)
    history.record(grid)
    expect(history.hasBack).toBe(true)
  })

  it('im losen Tab ist jedes Ersetzen ein Eintrag', async () => {
    const history = useViewHistoryStore()
    const { host, show } = environment()
    history.attach(host)
    history.record(open('a.md'), 0)
    history.record(open('b.md'), 0)
    history.record(open('c.md'), 0)
    await history.back()
    expect(show).toHaveBeenLastCalledWith(open('b.md'))
  })

  it('Schließen verwirft den Verlauf des Tabs', () => {
    const { history } = twoTabs()
    history.record(open('b.md'), 1)
    history.keep([0])
    history.showTab(0, board)
    history.showTab(1, open('b.md'))
    expect(history.hasBack).toBe(false)
  })

  it('höchstens 50 Einträge je Tab', async () => {
    const history = useViewHistoryStore()
    const { host, show } = environment()
    history.attach(host)
    const pages = Array.from({ length: MAX_ENTRIES + 3 }, (_, at): View => ({ kind: 'review', path: `${at}.md` }))
    for (const page of pages) history.record(page, 0)
    history.record(grid, 1)
    history.showTab(0)
    let steps = 0
    while (history.hasBack) {
      await history.back()
      steps += 1
    }
    expect(steps).toBe(MAX_ENTRIES - 1)
    expect(show).toHaveBeenLastCalledWith(pages[3])
  })
})
