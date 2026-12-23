import { describe, expect, it } from 'vitest'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

/** Der Wächter und die Markierung „Autopilot“ in der `spec.md` (always-on-agents/20): Abholen und Umzug der Auswahl. */

describe('Markierung „Autopilot“ im Repo (always-on-agents/20, Q86)', () => {
  it('holt ohne markiertes Feature nichts, auch eingeschaltet mit „alle Features“', async () => {
    const w = world()
    w.board.autopilot = false
    w.board.tickets = [ticket('01')]
    w.configure({ on: true, scope: { kind: 'all' } })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(w.published.at(-1)).toMatchObject({ known: true, pickable: [] })
  })

  it('holt, sobald das Feature markiert ist', async () => {
    const w = world()
    w.board.autopilot = false
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.board.autopilot = true
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('startet nicht mehr, wenn die Markierung zwischen Auswahl und Start wegfällt', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    const { selection } = w.pending[0]!.settings
    expect(await selection!.eligible()).toBe(true)
    w.board.autopilot = false
    expect(await selection!.eligible()).toBe(false)
  })
})

describe('Umzug der lokalen Auswahl (always-on-agents/20, Q109)', () => {
  const picked = { kind: 'picked' as const, features: ['f'], epics: [] }

  it('bietet die Übernahme an, solange eine Auswahl gespeichert ist; „alle Features“ ist keine', async () => {
    const w = world()
    w.board.autopilot = false
    w.configure({ scope: picked })
    w.open()
    w.dialog(true)
    await settled()
    expect(w.published.at(-1)!.selectionOffer).toEqual({ features: ['f'] })
    w.configure({ scope: { kind: 'all' } })
    await settled()
    expect(w.published.at(-1)!.selectionOffer).toBeUndefined()
  })

  it('„übernehmen“ markiert die Features, löscht die Auswahl, und das Angebot fällt weg', async () => {
    const w = world()
    w.board.autopilot = false
    w.board.tickets = [ticket('01')]
    w.configure({ on: true, scope: picked })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(await w.autopilot.adoptSelection(ENV)).toEqual({ adopted: ['f'] })
    expect(w.deps.markFeatures).toHaveBeenCalledWith(ENV, ['f'])
    expect(w.autopilot.configOf(ENV)).toMatchObject({ on: true, scope: { kind: 'all' } })
    await settled()
    expect(w.published.at(-1)!.selectionOffer).toBeUndefined()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('scheitert das Schreiben, bleibt die Auswahl samt Angebot', async () => {
    const w = world()
    w.board.autopilot = false
    w.marking.failing = ['f']
    w.configure({ scope: picked })
    w.open()
    w.dialog(true)
    await settled()
    expect(await w.autopilot.adoptSelection(ENV)).toEqual({ reason: 'write-failed', features: ['f'] })
    expect(w.autopilot.configOf(ENV).scope).toEqual(picked)
    w.refresh()
    await settled()
    expect(w.published.at(-1)!.selectionOffer).toEqual({ features: ['f'] })
  })
})
