import { describe, expect, it, vi } from 'vitest'
import { adoptSelection, type AdoptParts } from '@src/main/autopilot/adopt-selection'
import { DEFAULT_AUTOPILOT, type AutopilotConfig, type AutopilotScope } from '@src/shared/autopilot/config'
import type { Feature, FeatureAutopilotWrite, FeatureEditResult } from '@src/shared/workflow/model'
import { feature } from '../../builders'

/** „Auswahl ins Repo übernehmen“ (always-on-agents/20, Q109): markiert die Features der alten lokalen Auswahl (Q3). */

const board: Feature[] = [feature({ id: 'a' }), feature({ id: 'b', epic: 'welt' }), feature({ id: 'c', epic: 'welt' })]

/** Die lokale Konfiguration im Speicher und ein Schreiber, der je Feature antwortet, wie der Test es will. */
function parts(scope: AutopilotScope, answer: (id: string) => FeatureEditResult = () => ({ kind: 'saved' })) {
  let config: AutopilotConfig = { ...DEFAULT_AUTOPILOT, on: true, concurrency: 2, scope }
  const mark = vi.fn(async (ids: readonly string[]): Promise<FeatureAutopilotWrite[]> =>
    ids.map((id) => ({ feature: id, result: answer(id) }))
  )
  const deps: AdoptParts = {
    config: () => config,
    features: vi.fn(async () => board),
    mark,
    save: (next) => {
      config = next
    }
  }
  return { deps, mark, config: () => config }
}

describe('Auswahl übernehmen', () => {
  it('markiert die gewählten Features und die der gewählten Epics und löscht dann die lokale Auswahl', async () => {
    const w = parts({ kind: 'picked', features: ['a'], epics: ['welt'] })
    expect(await adoptSelection(w.deps)).toEqual({ adopted: ['a', 'b', 'c'] })
    expect(w.mark).toHaveBeenCalledWith(['a', 'b', 'c'])
    // Nur die Auswahl fällt weg; Schalter und Gleichzeitigkeit bleiben.
    expect(w.config()).toEqual({ ...DEFAULT_AUTOPILOT, on: true, concurrency: 2, scope: { kind: 'all' } })
  })

  it('hat ohne Auswahl nichts zu tun: „alle Features“ ist keine Auswahl', async () => {
    const w = parts({ kind: 'all' })
    expect(await adoptSelection(w.deps)).toEqual({ reason: 'no-selection' })
    expect(w.mark).not.toHaveBeenCalled()
  })

  it('behält die lokale Auswahl, wenn das Schreiben einer spec.md scheitert, und nennt das Feature', async () => {
    const scope: AutopilotScope = { kind: 'picked', features: ['a', 'b'], epics: [] }
    const w = parts(scope, (id) =>
      id === 'b' ? { kind: 'failed', reason: 'locked', entry: '.scratch/b/spec.md' } : { kind: 'saved' }
    )
    expect(await adoptSelection(w.deps)).toEqual({ reason: 'write-failed', features: ['b'] })
    expect(w.config().scope).toEqual(scope)
  })

  it('ein zweiter Versuch nach dem Fehler übernimmt und löscht die Auswahl', async () => {
    let fail = true
    const w = parts({ kind: 'picked', features: ['a', 'b'], epics: [] }, (id) =>
      fail && id === 'b' ? { kind: 'failed', reason: 'locked', entry: '.scratch/b/spec.md' } : { kind: 'saved' }
    )
    await adoptSelection(w.deps)
    fail = false
    expect(await adoptSelection(w.deps)).toEqual({ adopted: ['a', 'b'] })
    expect(w.config().scope).toEqual({ kind: 'all' })
  })

  it('übergeht ein Feature, das inzwischen weg ist, statt die Übernahme für immer zu sperren', async () => {
    const w = parts({ kind: 'picked', features: ['a', 'b'], epics: [] }, (id) =>
      id === 'a' ? { kind: 'refused', reason: 'gone' } : { kind: 'saved' }
    )
    expect(await adoptSelection(w.deps)).toEqual({ adopted: ['b'] })
    expect(w.config().scope).toEqual({ kind: 'all' })
  })

  it('löscht eine Auswahl, deren Features es alle nicht mehr gibt, ohne zu schreiben', async () => {
    const w = parts({ kind: 'picked', features: ['weg'], epics: [] })
    expect(await adoptSelection(w.deps)).toEqual({ adopted: [] })
    expect(w.mark).not.toHaveBeenCalled()
    expect(w.config().scope).toEqual({ kind: 'all' })
  })

  it('schreibt nichts und behält die Auswahl, solange sich das Board nicht lesen lässt', async () => {
    const w = parts({ kind: 'picked', features: ['a'], epics: [] })
    w.deps.features = async () => undefined
    expect(await adoptSelection(w.deps)).toEqual({ reason: 'unknown' })
    expect(w.mark).not.toHaveBeenCalled()
    expect(w.config().scope).toEqual({ kind: 'picked', features: ['a'], epics: [] })
  })

  it('löscht nur die Auswahl: Was sich während des Schreibens an der Konfiguration änderte, bleibt', async () => {
    const w = parts({ kind: 'picked', features: ['a'], epics: [] })
    w.mark.mockImplementationOnce(async (ids) => {
      w.deps.save({ ...w.config(), concurrency: 3 })
      return ids.map((id) => ({ feature: id, result: { kind: 'saved' } }))
    })
    await adoptSelection(w.deps)
    expect(w.config()).toMatchObject({ concurrency: 3, scope: { kind: 'all' } })
  })
})
