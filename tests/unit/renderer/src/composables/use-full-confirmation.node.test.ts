import { describe, expect, it, vi } from 'vitest'
import { useFullConfirmation } from '@src/renderer/src/composables/use-full-confirmation'

describe('useFullConfirmation', () => {
  it('hält die Wahl bis „Bestätigen“ und gibt sie genau einmal weiter', () => {
    const confirmed = vi.fn((key: string) => key.length)
    const full = useFullConfirmation(confirmed)
    expect(full.ask('full')).toBe(true)
    expect([full.pending.value, full.waiting.value]).toEqual([true, 'full'])
    expect(confirmed).not.toHaveBeenCalled()
    expect(full.confirm()).toBe(4)
    expect(full.confirm()).toBeUndefined()
    expect(confirmed).toHaveBeenCalledExactlyOnceWith('full')
  })

  it('wartet beim Weitermachen nicht mehr: Eine neue Frage daraus bleibt stehen', () => {
    const full: ReturnType<typeof useFullConfirmation<string, boolean>> = useFullConfirmation(
      (key: string) => full.pending.value || full.ask(key + '!')
    )
    full.ask('full')
    expect(full.confirm()).toBe(true)
    expect(full.waiting.value).toBe('full!')
  })

  it('verwirft mit „Abbrechen“ und mit einer Wahl, die nichts zu bestätigen hat', () => {
    const confirmed = vi.fn()
    const full = useFullConfirmation<string, void>(confirmed)
    expect(full.cancel()).toBe(false)
    full.ask('full')
    expect(full.cancel()).toBe(true)
    full.ask('full')
    expect(full.ask(undefined)).toBe(false)
    expect(full.pending.value).toBe(false)
    full.confirm()
    expect(confirmed).not.toHaveBeenCalled()
  })
})
