import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

// Eine Session ohne bekannten Ort im Session-Baum (sessions/42); früher der E2E-Fall in 22b-session-baum-menue (testing/44).

const session = (location: Session['location']): Session =>
  ({
    id: 'ohne-ort',
    title: 'Ohne Ort',
    status: 'running',
    location,
    lastActivity: Date.now(),
    archived: false
  }) as Session

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function tree() {
  const { wrapper } = mountWithApp(SessionTree, { attach: true })
  mounted = wrapper
  useSessionsStore().sessions = [session(undefined)]
  await flushPromises()
  return wrapper
}

const row = (wrapper: VueWrapper) => wrapper.get('[data-key="s:ohne-ort"]')

describe('SessionTree: Session ohne bekannten Ort', () => {
  it('nennt beim Öffnen den Grund unter der Zeile und als Meldung, der Fokus bleibt auf der Zeile', async () => {
    const wrapper = await tree()
    await row(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.get('.row-error').text()).toContain(
      'Lässt sich nicht öffnen: Minimap weiß noch nicht, wo die Session läuft.'
    )
    expect(wrapper.get('#session-tree-error').attributes('role')).toBe('alert')
    expect(wrapper.get('#session-tree-error').text()).toContain('Enter versucht es erneut.')
    expect(row(wrapper).attributes('aria-describedby')).toContain('session-tree-error')
    expect(document.activeElement).toBe(row(wrapper).element)
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('„Erneut versuchen“ lässt den Grund stehen, solange der Ort unbekannt ist, und fokussiert die Zeile', async () => {
    const wrapper = await tree()
    await row(wrapper).trigger('click')
    ;(document.activeElement as HTMLElement | null)?.blur()
    await wrapper.get('.row-error button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.row-error').exists()).toBe(true)
    expect(document.activeElement).toBe(row(wrapper).element)
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('räumt den Grund weg, sobald der Ort bekannt ist', async () => {
    const wrapper = await tree()
    await row(wrapper).trigger('click')
    await flushPromises()
    useSessionsStore().sessions = [session('terminal')]
    await flushPromises()
    expect(wrapper.find('.row-error').exists()).toBe(false)
    expect(wrapper.find('#session-tree-error').exists()).toBe(false)
    expect(row(wrapper).attributes('aria-describedby') ?? '').not.toContain('session-tree-error')
  })
})
