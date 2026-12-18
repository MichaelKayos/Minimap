import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

// Der Tooltip einer Zeile im Session-Baum (sessions/42); früher der E2E-Fall in 22b-session-baum-menue (testing/44).
// Die Stelle prüft tests/unit/renderer/src/sessions/session-tree-tip.node.test.ts, den Inhalt SessionTreeParts.test.ts.

const session = {
  id: 'wartet',
  title: 'Wartende',
  status: 'needs-you',
  location: 'terminal',
  lastActivity: Date.now(),
  archived: false
} as Session

let mounted: VueWrapper | undefined
beforeEach(() => {
  vi.useFakeTimers()
  // happy-dom kennt `:hover` nicht; die Maus steht auf der Zeile.
  const matches = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
    return selector === ':hover' ? true : matches.call(this, selector)
  })
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function tree() {
  const { wrapper } = mountWithApp(SessionTree, { attach: true })
  mounted = wrapper
  useSessionsStore().sessions = [session]
  await flushPromises()
  return wrapper
}

const row = (wrapper: VueWrapper) => wrapper.get('[data-key="s:wartet"]')

describe('SessionTree: Tooltip einer Zeile', () => {
  it('kommt nach 500 ms auf der Zeile, beschreibt sie und geht, wenn die Maus den Baum verlässt', async () => {
    const wrapper = await tree()
    await row(wrapper).trigger('mouseenter')
    vi.advanceTimersByTime(499)
    await flushPromises()
    expect(wrapper.find('#session-tree-tip').exists()).toBe(false)

    vi.advanceTimersByTime(1)
    await flushPromises()
    expect(wrapper.get('#session-tree-tip').attributes('role')).toBe('tooltip')
    expect(wrapper.get('#session-tree-tip').text()).toContain('Wartende')
    expect(row(wrapper).attributes('aria-describedby')).toBe('session-tree-tip')

    await wrapper.get('#session-tree').trigger('mouseleave')
    expect(wrapper.find('#session-tree-tip').exists()).toBe(false)
    expect(row(wrapper).attributes('aria-describedby')).toBeUndefined()
  })
})
