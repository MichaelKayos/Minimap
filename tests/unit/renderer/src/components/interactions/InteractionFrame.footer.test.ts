// Ticket 04, Politur: Kopf mit Session, Statuswort und Version; Fuß mit Adressat, Vorschau der
// technischen Daten, eigener Antwort in der Vorschau und Strg/Cmd+Enter für die Hauptaktion.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { appShortcut } from '@src/renderer/src/app/shortcut'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i1',
  version: 2,
  title: 'Navigation vergleichen',
  sessionId: sid('s1'),
  state: 'pending',
  draft: 'top',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountFrame(item: FrameItem = base, open: () => unknown = () => ({ tabId: 'g1' })) {
  const api = createFakeApi()
  api.answer(interactions.open, open as never)
  return mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
}

const mainKey = { key: 'Enter', [appShortcut.modifier]: true }

describe('Kopf und Fuß des App-Rahmens', () => {
  it('nennt im Kopf die Session ohne wiederholte Beschriftung, das Statuswort und die Version', async () => {
    const { wrapper } = mountFrame()
    useSessionsStore().sessions = [session({ id: 's1', title: 'Frontend', kind: 'terminal' })]
    await flushPromises()
    const head = wrapper.get('header')
    expect(head.get('[data-test="origin"]').text()).toBe('Frontend')
    expect(head.get('[data-test="status-word"]').text()).toBe('Offen')
    expect(head.get('[data-test="status-word"]').classes()).toContain('status-needs-you')
    expect(head.text()).toContain('Version 2')
    expect(head.text()).not.toContain('Session Frontend')
    expect(head.text()).not.toContain('Umgebung')
  })

  it('richtet die Antwort an die Session, ohne bekannte Session an Claude', async () => {
    const { wrapper } = mountFrame()
    await flushPromises()
    expect(wrapper.get('[data-test="recipient"]').text()).toBe('An Claude')
    useSessionsStore().sessions = [session({ id: 's1', title: 'Frontend' })]
    await flushPromises()
    expect(wrapper.get('[data-test="recipient"]').text()).toBe('An Frontend')
  })

  it('zeigt beim Schreiben den eigenen Text statt der Auswahl in der Vorschau', async () => {
    const { wrapper } = mountFrame()
    await flushPromises()
    expect(wrapper.get('[data-test="draft"]').text()).toBe('Kopfleiste')
    await button(wrapper, 'Eigene Antwort').trigger('click')
    await wrapper.get('textarea').setValue('Beides behalten')
    expect(wrapper.find('[data-test="draft"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="own"]').text()).toBe('Beides behalten')
  })

  it('klappt mit „Vorschau“ die technischen Daten auf, ohne zu senden', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    const preview = button(wrapper, 'Vorschau')
    expect(preview.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('[data-test="technical"]').exists()).toBe(false)
    await preview.trigger('click')
    expect(preview.attributes('aria-expanded')).toBe('true')
    expect(JSON.parse(wrapper.get('[data-test="technical"]').text())).toEqual({
      kind: 'answer',
      version: 2,
      payload: { layout: 'top' }
    })
    expect(wrapper.findAll('button.primary')).toHaveLength(1)
    expect(api.interactions.send).not.toHaveBeenCalled()
  })

  it('bietet „Vorschau“ erst an, wenn es etwas zu senden gibt', async () => {
    const { draft: _draft, ...empty } = base
    const { wrapper } = mountFrame(empty)
    await flushPromises()
    expect(button(wrapper, 'Vorschau').attributes('disabled')).toBeDefined()
  })

  it('löst mit Strg/Cmd+Enter die Hauptaktion aus, beim Schreiben die eigene Antwort', async () => {
    const { wrapper, api } = mountFrame()
    api.answer(interactions.send, () => ({ reason: 'conflict' }))
    await flushPromises()
    expect(wrapper.get('[data-test="send"] kbd').text()).toBe(
      appShortcut.modifier === 'metaKey' ? 'Cmd+Enter' : 'Strg+Enter'
    )
    await wrapper.get('section').trigger('keydown', mainKey)
    await flushPromises()
    await button(wrapper, 'Eigene Antwort').trigger('click')
    await wrapper.get('textarea').setValue('Beides behalten')
    await wrapper.get('textarea').trigger('keydown', { ...mainKey, isComposing: true })
    await wrapper.get('textarea').trigger('keydown', mainKey)
    await flushPromises()
    expect(api.interactions.send.mock.calls.map(([input]) => [input.action, input.optionId, input.text])).toEqual([
      ['send', 'top', undefined],
      ['own', undefined, 'Beides behalten']
    ])
  })

  it('bietet bei fehlender Seite „Erneut laden“ statt „Hier öffnen“ an', async () => {
    const { wrapper, api } = mountFrame(base, () => ({ reason: 'unavailable' }))
    await flushPromises()
    expect(wrapper.text()).toContain('Seite nicht verfügbar')
    expect(wrapper.get('[data-test="reopen"]').text()).toBe('Erneut laden')
    api.answer(interactions.open, () => ({ tabId: 'g1' }))
    await wrapper.get('[data-test="reopen"]').trigger('click')
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-test="reopen"]').exists()).toBe(false)
  })
})

function button(wrapper: ReturnType<typeof mountFrame>['wrapper'], text: string) {
  const found = wrapper.findAll('button').find((each) => each.text() === text)
  if (!found) throw new Error(`Kein Knopf „${text}“`)
  return found
}
