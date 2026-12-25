import { describe, expect, it } from 'vitest'
import { defaultDeliverySettings, deliverySettingsSchema } from '@src/shared/agent-inbox/delivery'
import { INBOX_LIMITS, limitSetting, shownLimit, withLimit } from '@src/renderer/src/settings/inbox-limits'
import { safeParse } from 'valibot'

describe('Grenzen der Inbox als Zahlenfelder (app-rahmen/87)', () => {
  it('jede Grenze des Schemas genau einmal, Bereiche innerhalb des Schemas', () => {
    const keys = INBOX_LIMITS.map((limit) => limit.key)
    expect(new Set(keys).size).toBe(10)
    for (const limit of INBOX_LIMITS) {
      expect(safeParse(deliverySettingsSchema, { ...defaultDeliverySettings, [limit.key]: limit.min }).success).toBe(
        true
      )
      expect(safeParse(deliverySettingsSchema, { ...defaultDeliverySettings, [limit.key]: limit.max }).success).toBe(
        true
      )
    }
  })

  it('die Kennung der Zeile wie im Filterindex', () => {
    expect(limitSetting('turnMinutes')).toBe('limit-turnminutes')
  })

  it('eine freie Grenze ohne Wert oder mit 0 ist leer; Pflichtgrenzen zeigen auch 0', () => {
    const settings = { ...defaultDeliverySettings, delegations: 0, hourly: 0, perAgent: 4 }
    expect(shownLimit(settings, 'hourly')).toBeUndefined()
    expect(shownLimit(settings, 'queue')).toBeUndefined()
    expect(shownLimit(settings, 'perAgent')).toBe(4)
    expect(shownLimit(settings, 'delegations')).toBe(0)
  })

  it('setzt einen Wert und löscht den Schlüssel einer geleerten freien Grenze, ohne die Vorlage zu ändern', () => {
    const settings = { ...defaultDeliverySettings, hourly: 12 }
    expect(withLimit(settings, 'concurrent', 5)).toEqual({ ...settings, concurrent: 5 })
    const cleared = withLimit(settings, 'hourly', undefined)
    expect('hourly' in cleared).toBe(false)
    expect(settings.hourly).toBe(12)
  })

  it('eine Pflichtgrenze verliert ihren Schlüssel nie', () => {
    expect(withLimit(defaultDeliverySettings, 'concurrent', undefined)).toEqual(defaultDeliverySettings)
  })
})
