import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import type { Session } from '@src/shared/session'
import { useTerminalSlots } from '@src/renderer/src/composables/use-terminal-slots'

describe('useTerminalSlots: Stellen und Abgleich der Terminals (infrastructure/27)', () => {
  it('gleicht ab, sobald die Sessions da sind und wenn sich die Felder ändern', async () => {
    const sessions = shallowRef<Session[]>()
    const fields = ref<string[]>([])
    const sync = vi.fn()
    useTerminalSlots({ sessions: () => sessions.value, terminalIds: () => fields.value, sync })
    expect(sync).not.toHaveBeenCalled()
    const list = [{ id: 's1' }] as Session[]
    sessions.value = list
    await nextTick()
    expect(sync).toHaveBeenCalledWith(list)
    fields.value = ['s1']
    await nextTick()
    expect(sync).toHaveBeenCalledTimes(2)
  })

  it('merkt sich Stellen und vergisst sie ohne Element', () => {
    const { tileSlots, setSlot } = useTerminalSlots({ sessions: () => undefined, terminalIds: () => [], sync: vi.fn() })
    const slot = {} as HTMLElement
    setSlot(tileSlots, 's1', slot)
    expect(tileSlots.get('s1')).toBe(slot)
    setSlot(tileSlots, 's1', undefined)
    expect(tileSlots.has('s1')).toBe(false)
  })
})
