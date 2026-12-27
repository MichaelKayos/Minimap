import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  contextReading,
  contextUsage,
  contextView,
  lastKnown,
  selectedModel,
  withThreshold
} from '@src/shared/sessions/native-context-usage'
import { readSettings } from '@src/shared/settings'

const reported = v.parse(contextUsage, { used: 70000, limit: 100000, origin: 'reported', model: 'm', current: true })
const unknownParts = { instructions: undefined, skills: undefined, files: undefined, conversation: undefined }

describe('Kontextanzeige mit Herkunft', () => {
  it('rechnet Prozent und freie Kapazität nur bei aktueller Messung des gewählten Modells', () => {
    expect(contextView(reported, 'm')).toEqual({
      state: 'reported',
      used: 70000,
      limit: 100000,
      fraction: 0.7,
      free: 30000,
      level: 1,
      parts: unknownParts
    })
  })

  it('zeigt eine Schätzung nur mit Wert und Grenze, ohne Prozent und freie Kapazität', () => {
    const estimated = contextView({ ...reported, origin: 'estimated' }, 'm')
    expect(estimated).toEqual({ state: 'estimated', used: 70000, limit: 100000, level: 1, parts: unknownParts })
  })

  it('trägt den Zeitpunkt der Messung in die Anzeige, auch als zuletzt bekannt', () => {
    const stamped = { ...reported, measuredAt: 1700000000000 }
    expect(v.is(contextUsage, stamped)).toBe(true)
    expect(v.is(contextReading, { used: 1, limit: 2, origin: 'estimated', measuredAt: 5 })).toBe(true)
    expect(contextView(stamped, 'm').measuredAt).toBe(1700000000000)
    expect(contextView(lastKnown(stamped), 'm')).toMatchObject({ state: 'last-known', measuredAt: 1700000000000 })
    expect(contextView(lastKnown(reported), 'm')).not.toHaveProperty('measuredAt')
  })

  it('zeigt einen früheren Wert als zuletzt bekannt ohne Prozent, freie Kapazität oder Hinweis', () => {
    const view = contextView(lastKnown(reported), 'm')
    expect(view).toEqual({ state: 'last-known', used: 70000, limit: 100000, level: 0, parts: unknownParts })
  })

  it('entwertet die Messung beim Wechsel auf ein anderes Modell und lässt fehlende Messungen unbekannt', () => {
    expect(contextView(reported, 'other')).toEqual({ state: 'unknown', level: 0, parts: unknownParts })
    expect(contextView(undefined, 'm')).toEqual({ state: 'unknown', level: 0, parts: unknownParts })
    expect(contextView(reported, undefined).state).toBe('last-known')
  })

  it('liest einen gespeicherten Stand vor M15 als zuletzt bekannt ohne Herkunft und Modell', () => {
    const old = v.parse(contextUsage, { used: 48640, limit: 128000 })
    expect(old).toEqual({ used: 48640, limit: 128000 })
    expect(contextView(old, 'm')).toMatchObject({ state: 'last-known', used: 48640, limit: 128000 })
    expect(v.is(contextUsage, { used: 1, limit: 0 })).toBe(false)
  })

  it.each([
    [69999, 0],
    [70000, 1],
    [84999, 1],
    [85000, 2],
    [94999, 2],
    [95000, 3],
    [120000, 3]
  ])('meldet bei %i von 100.000 Tokens Hinweisstufe %i', (used, level) => {
    expect(contextView({ ...reported, used }, 'm').level).toBe(level)
  })

  it('rechnet nach geänderter Grenze desselben Modells mit der neuen Grenze und eigenen Schwellen', () => {
    const wider = { ...reported, used: 90000, limit: 1000000 }
    expect(contextView({ ...reported, used: 90000 }, 'm').level).toBe(2)
    expect(contextView(wider, 'm')).toMatchObject({ fraction: 0.09, free: 910000, level: 0 })
    expect(contextView({ ...reported, used: 60000 }, 'm', [50, 60, 90]).level).toBe(2)
  })

  it('zeigt nur Anteile, die der Anbieter selbst aufschlüsselt', () => {
    const parts = { files: 1200, conversation: 3000 }
    const view = contextView({ ...reported, parts }, 'm')
    expect(view.parts).toEqual({ instructions: undefined, skills: undefined, files: 1200, conversation: 3000 })
    expect(v.is(contextReading, { used: 1, limit: 2, origin: 'reported', parts: { billing: 3 } })).toBe(false)
    expect(v.is(contextReading, { used: 1, limit: 2, origin: 'last-known' })).toBe(false)
  })

  it('wählt im Lauf dessen Modell, sonst das Modell des Entwurfs', () => {
    const lastRun = { config: { model: 'm' } }
    expect(selectedModel({ phase: 'active', config: { model: 'run' }, lastRun }, 'draft')).toBe('run')
    expect(selectedModel({ phase: 'free', lastRun }, 'draft')).toBe('draft')
    expect(selectedModel({ phase: 'free', lastRun }, undefined)).toBe('m')
    expect(selectedModel({ phase: 'ended', lastRun: null }, undefined)).toBeUndefined()
  })

  it('liest gespeicherte Schwellen mit Vorgabe 70/85/95 und fällt bei ungültigen Werten darauf zurück', () => {
    expect(readSettings({}).values.contextThresholds).toEqual([70, 85, 95])
    expect(readSettings({ contextThresholds: [50, 60, 90] }).values.contextThresholds).toEqual([50, 60, 90])
    for (const stored of [[85, 70, 95], [70, 85, 100], [0, 85, 95], [70, 70, 95], [70, 85], 'x', [70.5, 85, 95]]) {
      const read = readSettings({ contextThresholds: stored })
      expect(read.values.contextThresholds).toEqual([70, 85, 95])
      expect(read.invalid).toEqual(['contextThresholds'])
    }
    expect(withThreshold([70, 85, 95], 1, 80)).toEqual([70, 80, 95])
    expect(withThreshold([70, 85, 95], 1, 96)).toBeUndefined()
    expect(withThreshold([70, 85, 95], 2, Number.NaN)).toBeUndefined()
  })
})
