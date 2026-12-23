import { describe, expect, it, vi } from 'vitest'
import { createHandoffsPending } from '@src/main/studio/handoffs-pending'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

describe('Ausstehende Aufträge für die Token-Blöcke (design-systems/08, N5)', () => {
  const env = absolutePath('/projekt')
  const session = sid('11111111-1111-4111-8111-111111111111')

  it('fragt die angemeldete Warteschlange; ohne sie und nach dem Abmelden steht nichts aus', () => {
    const relay = createHandoffsPending()
    expect(relay.pending(env, 'pr-a', session)).toBe(false)
    const pending = vi.fn(() => true)
    const provided = relay.provide({ pending, running: () => 2 })
    expect(relay.pending(env, 'pr-a', session)).toBe(true)
    expect(pending).toHaveBeenCalledWith(env, 'pr-a', session)
    expect(relay.running()).toBe(2)
    provided.dispose()
    expect(relay.pending(env, 'pr-a', session)).toBe(false)
    expect(relay.running()).toBe(0)
  })

  it('das Abmelden einer alten Warteschlange lässt eine neuere angemeldet', () => {
    const relay = createHandoffsPending()
    const old = relay.provide({ pending: () => false, running: () => 0 })
    relay.provide({ pending: () => true, running: () => 1 })
    old.dispose()
    expect(relay.pending(env, 'pr-a', undefined)).toBe(true)
  })
})
