import { useManualStore } from '@src/renderer/src/stores/manual'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { historyView, MAX_ENTRIES, type View } from '@src/renderer/src/frame/view-history'
import { setShares, single, split } from '@src/renderer/src/frame/layout'
import { useViewHistoryStore, type ViewHistoryHost } from '@src/renderer/src/stores/view-history'

const grid: View = { kind: 'grid' }
const features: View = { kind: 'features' }
const board: View = { kind: 'board', feature: 'f' }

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
    history.recordWorkspace('record', before, after)
    expect(history.hasBack).toBe(true)
    await history.back()
    expect(show).toHaveBeenLastCalledWith({ ...before, restoreShares: true })
    expect(history.hasForward).toBe(true)
    await history.forward()
    expect(show).toHaveBeenLastCalledWith({ ...after, restoreShares: true })
    expect(history.hasForward).toBe(false)
  })

  it('Auswahl einer anderen Ansicht beginnt einen eigenen Verlauf', async () => {
    const history = useViewHistoryStore()
    const { host, show } = environment()
    history.attach(host)
    history.record(grid)
    history.record(features)
    history.recordWorkspace('reset', features, board)
    expect(history.hasBack).toBe(false)
    expect(history.hasForward).toBe(false)
    await history.back()
    expect(show).not.toHaveBeenCalled()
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
  history.recordWorkspace('record', features, board)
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
  history.recordWorkspace('record', before, after)

  await history.back()
  expect(show).toHaveBeenLastCalledWith({ ...before, restoreShares: true })
  expect(history.hasBack).toBe(false)
})

it('behält beim Handbuchbesuch die Teilung und ruft die Wächter nur beim echten Wechsel auf', async () => {
  const { host, state, show } = environment()
  const history = useViewHistoryStore()
  const manual = useManualStore()
  history.attach(host)
  history.record(grid)
  state.now = { kind: 'open', layout: setShares(split(single('p1'), 'p1', 'right', 'p2'), [], [23, 77]) }
  history.record(state.now)
  const before = state.now
  manual.open('first')
  manual.select('board')
  manual.select('fields')
  expect(history.hasForward).toBe(false)
  await history.back()
  expect(manual.visible).toBe(false)
  expect(state.now).toBe(before)
  expect(show).not.toHaveBeenCalled()
  expect(history.hasForward).toBe(true)
  await history.back()
  expect(state.now).toEqual(grid)
  await history.forward()
  expect(state.now.kind).toBe('open')
  await history.forward()
  expect(manual.visible).toBe(true)
  expect(manual.current).toBe('fields')
  expect(show).toHaveBeenCalledTimes(2)
})

it('verwirft den Vorwärtsweg bei neuer Navigation und trennt Fenster voneinander', async () => {
  const history = useViewHistoryStore()
  history.attach(environment().host)
  history.record(grid)
  useManualStore().open()
  await history.back()
  expect(history.hasForward).toBe(true)
  expect(useViewHistoryStore(createPinia()).hasForward).toBe(false)
  history.record(board)
  expect(history.hasForward).toBe(false)
})

it('verwirft Vor zum Handbuch beim Wechsel auch dann, wenn der Verlauf bereits voll ist', async () => {
  const history = useViewHistoryStore()
  history.attach(environment().host)
  for (let i = 0; i < MAX_ENTRIES; i++) history.record(i % 2 ? features : grid)
  useManualStore().open('move')
  await history.back()
  expect(history.hasForward).toBe(true)
  history.record(board)
  expect(history.hasForward).toBe(false)
})
