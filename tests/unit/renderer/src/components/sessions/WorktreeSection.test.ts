import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import WorktreeEnded from '@src/renderer/src/components/sessions/WorktreeEnded.vue'
import WorktreeSection from '@src/renderer/src/components/sessions/WorktreeSection.vue'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import type { WorktreeSectionId } from '@src/shared/settings'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function section(
  props: { section?: WorktreeSectionId; count?: number } = {},
  slots: Record<string, string> = {},
  pinia = createPinia()
) {
  setActivePinia(pinia)
  const { wrapper, api } = mountWithApp(WorktreeSection, {
    props: { section: 'commits', heading: 'Commits', ...props },
    slots: { default: '<p class="inhalt">Inhalt</p>', ...slots },
    pinia,
    attach: true
  })
  mounted = wrapper
  const toggle = wrapper.get('h2 > button.section-toggle')
  const open = () => {
    const expanded = toggle.attributes('aria-expanded') === 'true'
    // Wort und Bild sagen dasselbe; der Inhalt bleibt im Dokument.
    expect(wrapper.get('.inhalt').isVisible()).toBe(expanded)
    return expanded
  }
  return { wrapper, api, pinia, toggle, open }
}

describe('Abschnitt zum Zuklappen (worktree-management/29, Q48, Q51)', () => {
  it('Überschrift als Knopf mit Titel und Zahl, ab Werk offen, mit Verweis auf den Inhalt', () => {
    const { wrapper, toggle, open } = section({ count: 3 })
    expect(toggle.element.tagName).toBe('BUTTON')
    expect(toggle.find('svg').exists()).toBe(true)
    expect(toggle.findAll('span').map((part) => part.text())).toEqual(['Commits', '3'])
    expect(open()).toBe(true)
    expect(wrapper.get('.section-body').attributes('id')).toBe(toggle.attributes('aria-controls'))
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe(wrapper.get('h2').attributes('id'))
  })

  it('ein Klick klappt zu und merkt es je Abschnitt, die anderen bleiben', async () => {
    const { api, pinia, toggle, open } = section({ count: 3 })
    useSettingsStore().set('worktreeSections', { ended: true })
    await toggle.trigger('click')
    expect(open()).toBe(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'worktreeSections',
      value: { ended: true, commits: false }
    })
    mounted?.unmount()
    // Ein anderer Worktree, derselbe Stand.
    const again = section({ count: 1 }, {}, pinia)
    expect(again.open()).toBe(false)
    await again.toggle.trigger('click')
    expect(again.open()).toBe(true)
  })

  it('mit 0 Einträgen zu; Aufklappen geht, wird aber nicht gemerkt', async () => {
    const { wrapper, api, toggle, open } = section({ count: 0 })
    expect(open()).toBe(false)
    expect(toggle.text()).toContain('0')
    await toggle.trigger('click')
    expect(open()).toBe(true)
    await toggle.trigger('click')
    expect(open()).toBe(false)
    expect(api.settings.set).not.toHaveBeenCalled()
    // Kommt etwas dazu, gilt wieder der gemerkte Stand.
    await wrapper.setProps({ count: 1 })
    expect(open()).toBe(true)
  })

  it('statt der Zahl ein anderes Wort; leer ist er nach der Zahl', () => {
    const { wrapper, open } = section({ count: 5 }, { count: '0 von 5' })
    expect(wrapper.get('.count').text()).toBe('0 von 5')
    expect(open()).toBe(true)
  })

  it('„n beendet“ ist ab Werk zu, ohne zweite Zahl; aufgeklappt öffnet ein Klick die Session', async () => {
    const ended = session({ id: 'e', title: 'Früher', status: 'ended' })
    const { wrapper, api } = mountWithApp(WorktreeEnded, { props: { sessions: [ended] }, attach: true })
    mounted = wrapper
    const toggle = wrapper.get('.worktree-ended .section-toggle')
    expect(toggle.text()).toBe('1 beendet')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('.session-row').isVisible()).toBe(false)
    await toggle.trigger('click')
    expect(wrapper.get('.session-row').isVisible()).toBe(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'worktreeSections', value: { ended: true } })
    await wrapper.get('.session-row').trigger('click')
    expect(wrapper.emitted('open')).toEqual([[ended]])
  })
})
