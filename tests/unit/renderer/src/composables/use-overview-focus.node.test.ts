import { describe, expect, it, vi } from 'vitest'
import { effectScope, ref, shallowRef } from 'vue'
import { useOverviewFocus } from '@src/renderer/src/composables/use-overview-focus'
import type { StatusChoice } from '@src/renderer/src/sessions/session-identity'

function setup(status: StatusChoice[], counters: Record<string, { focus: () => void }>) {
  const selected = ref(status)
  const overview = shallowRef({
    querySelector: (selector: string) =>
      Object.entries(counters).find(([name]) => selector.includes(`status-${name} `))?.[1] ?? null
  } as unknown as HTMLElement)
  const focusHeading = vi.fn()
  const clearStatus = vi.fn(() => {
    const before = selected.value
    selected.value = []
    return before
  })
  const focus = effectScope().run(() =>
    useOverviewFocus({
      overview,
      focusHeading,
      tableMode: ref(false),
      inRaster: () => undefined,
      statusFilter: () => selected.value,
      clearStatus
    })
  )!
  const escape = () => {
    const event = { key: 'Escape', defaultPrevented: false, preventDefault: vi.fn() }
    focus.clearFilterOnEscape(event as unknown as KeyboardEvent)
    return event
  }
  return { focus, focusHeading, clearStatus, escape }
}

describe('useOverviewFocus: Fokus nach „Alle zeigen“ (F14, infrastructure/24)', () => {
  it('Esc hebt den Statusfilter auf, der Fokus geht an den Zähler, der ihn gesetzt hatte', async () => {
    const counter = { focus: vi.fn() }
    const { escape, clearStatus } = setup(['free'], { free: counter })
    expect(escape().preventDefault).toHaveBeenCalled()
    await vi.waitFor(() => expect(counter.focus).toHaveBeenCalled())
    expect(clearStatus).toHaveBeenCalled()
  })

  it('ohne passenden Zähler geht der Fokus an die Überschrift', async () => {
    const { focus, focusHeading } = setup(['free'], {})
    await focus.showAll()
    expect(focusHeading).toHaveBeenCalled()
  })

  it('ohne Filter geht Esc weiter', () => {
    const { escape, clearStatus } = setup([], {})
    expect(escape().preventDefault).not.toHaveBeenCalled()
    expect(clearStatus).not.toHaveBeenCalled()
  })
})
