import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NativeWorkContext from '@src/renderer/src/components/sessions/NativeWorkContext.vue'
import WorkContextSessions from '@src/renderer/src/components/work-contexts/WorkContextSessions.vue'
import type { SectionRight } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import type { SessionLink } from '@src/shared/work-contexts/session-links'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

// Anhang am Eingabefeld und Reiter „Sessions“ (M15, Ticket 58; Clickdummy Weg 03, D47, D48, D54).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const other = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const goal = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'goal', text: 'Git-Leiste bauen' }
const layouts = [{ section: 'goal', kind: 'goal' as const, name: 'Ziel', hidden: false, base: true }]
const rights: SectionRight[] = [{ section: 'goal', role: 'read', confirm: false, export: true }]
const digest = baseDigest(baseContext([goal], layouts, rights))
const context = {
  id,
  projectId: 'p',
  title: 'Git-Leiste',
  revision: 3,
  created: 1,
  updated: 1,
  entries: [goal],
  conflicts: []
}
const link = (session: string, extra: Partial<SessionLink> = {}): SessionLink => ({
  session,
  contextId: id,
  origin: true,
  role: 'target',
  instance: 'codex',
  account: 'konto-a',
  created: 1,
  updated: 1,
  ...extra
})

function mountWith<C extends typeof NativeWorkContext | typeof WorkContextSessions>(
  component: C,
  props: Record<string, unknown>,
  links: SessionLink[],
  uses: { session: string; commandId: string; revision: number }[] = []
) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const { wrapper, api } = mountWithApp(component, {
    pinia,
    props: props as never,
    api: {
      host: { id: 'linux' },
      workContexts: {
        sessions: () =>
          Promise.resolve({
            value: { links, uses: uses.map((use) => ({ ...use, contextId: id, outcome: 'sent' as const, at: 2 })) }
          }),
        read: () => Promise.resolve({ value: context }),
        structure: () => Promise.resolve({ value: layouts }),
        access: () => Promise.resolve({ value: { sections: rights, grants: [] } }),
        detachSession: () => Promise.resolve({ value: true as const }),
        attachSession: () => Promise.resolve({ value: true as const })
      }
    }
  })
  mounted = wrapper
  useWorkContextsStore().contexts = [
    { id, projectId: 'p', title: 'Git-Leiste', revision: 3, created: 1, updated: 1 },
    { id: other, projectId: 'p', title: 'Release', revision: 1, created: 1, updated: 1 }
  ]
  return { wrapper, api, store: useWorkContextSessionsStore() }
}

describe('Anhang am Eingabefeld (Ticket 58)', () => {
  it('zeigt Name und Fassung, die Vorschau auf Wunsch und entfernt den Anhang ohne Versand', async () => {
    const { wrapper, api, store } = mountWith(NativeWorkContext, { sessionId: 's1', fresh: true }, [
      link('s1', { attached: { revision: 3, digest } })
    ])
    await store.load()
    await flushPromises()
    expect(wrapper.get('h2').text()).toBe('Teile deine Gedanken')
    expect(wrapper.get('.attachment b').text()).toBe('Git-Leiste · V3')
    expect(wrapper.get('.attachment small').text()).toBe('Angehängt · Noch nicht gesendet')
    expect(wrapper.get('.preview').text()).toContain('Git-Leiste bauen')
    await wrapper.get('.remove').trigger('click')
    await flushPromises()
    expect(api.workContexts.detachSession).toHaveBeenCalledWith({ session: 's1' })
    expect(api.native.start).not.toHaveBeenCalled()
  })

  it('bei Gleichstand bietet er die Stände und „Ohne Kontext“ an', async () => {
    const { wrapper, store } = mountWith(NativeWorkContext, { sessionId: 's1', fresh: false }, [])
    await store.begin('s1', { kind: 'tie', ids: [id, other], reason: 'checkout' })
    await flushPromises()
    expect(wrapper.get('.choice b').text()).toBe('Arbeitsstand auswählen · Arbeitskopie')
    expect(wrapper.findAll('.choice button').map((button) => button.text())).toEqual([
      'Git-Leiste',
      'Release',
      'Ohne Kontext'
    ])
  })

  it('nach dem Versand steht die verwendete Fassung als Wort', async () => {
    const { wrapper, store } = mountWith(
      NativeWorkContext,
      { sessionId: 's1', fresh: false },
      [link('s1')],
      [{ session: 's1', commandId: 'c1', revision: 3 }]
    )
    await store.load()
    await flushPromises()
    expect(wrapper.get('.relation').text()).toBe('Git-Leiste · Verwendet · V3')
  })

  it('wechselt das Schreibziel zu einem anderen aktiven Stand, ohne neuen Startort (S-30)', async () => {
    const { wrapper, api, store } = mountWith(
      NativeWorkContext,
      { sessionId: 's1', fresh: false },
      [link('s1')],
      [{ session: 's1', commandId: 'c1', revision: 3 }]
    )
    await store.load()
    await flushPromises()
    const toggle = wrapper.get('.retarget > button')
    expect(toggle.text()).toBe('Schreibziel wechseln')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    const choices = wrapper.findAll('.retarget .choice button')
    expect(choices.map((button) => button.text())).toEqual(['Release'])
    await choices[0]!.trigger('click')
    await flushPromises()
    expect(api.workContexts.attachSession).toHaveBeenCalledWith(
      expect.objectContaining({ contextId: other, session: 's1', origin: false })
    )
    expect(api.native.start).not.toHaveBeenCalled()
  })

  it('nach „Ohne Kontext“ lässt sich wieder ein Stand wählen, ohne neuen Startort (S-30)', async () => {
    const { wrapper, api, store } = mountWith(NativeWorkContext, { sessionId: 's1', fresh: false }, [
      link('s1', { role: 'none' })
    ])
    await store.load()
    await flushPromises()
    const toggle = wrapper.get('.retarget > button')
    expect(toggle.text()).toBe('Arbeitsstand auswählen')
    await toggle.trigger('click')
    const choices = wrapper.findAll('.retarget .choice button')
    expect(choices.map((button) => button.text())).toEqual(['Git-Leiste', 'Release'])
    await choices[1]!.trigger('click')
    await flushPromises()
    expect(api.workContexts.attachSession).toHaveBeenCalledWith(
      expect.objectContaining({ contextId: other, session: 's1', origin: false })
    )
  })

  it('eine Session ohne jede Verknüpfung zeigt keinen Wechsel', async () => {
    const { wrapper, store } = mountWith(NativeWorkContext, { sessionId: 's1', fresh: false }, [])
    await store.load()
    await flushPromises()
    expect(wrapper.find('.retarget').exists()).toBe(false)
  })

  it('sagt am Chat „Schreibzugriff ruht“, solange das Schreibziel nicht aktiv ist (S-56, S-63)', async () => {
    const { wrapper, store } = mountWith(
      NativeWorkContext,
      { sessionId: 's1', fresh: false },
      [link('s1')],
      [{ session: 's1', commandId: 'c1', revision: 3 }]
    )
    await store.load()
    await flushPromises()
    expect(wrapper.find('.write-paused').exists()).toBe(false)
    // Der Zustand kommt mit der Liste, die jedes Fenster nach einem Zustandswechsel neu liest.
    const contexts = useWorkContextsStore()
    const paused = (state: 'paused' | 'active') =>
      (contexts.contexts = contexts.contexts.map((item) => (item.id === id ? { ...item, state } : item)))
    paused('paused')
    await flushPromises()
    expect(wrapper.get('.write-paused').text()).toBe('Schreibzugriff ruht')
    paused('active')
    await flushPromises()
    expect(wrapper.find('.write-paused').exists()).toBe(false)
  })
})

describe('Reiter „Sessions“ eines Arbeitsstands (Ticket 58, D48)', () => {
  it('zeigt nur zugehörige Chats mit Titel, Agent, Arbeitskopie und Beziehung; ein Klick öffnet rechts', async () => {
    const { wrapper, api, store } = mountWith(WorkContextSessions, { id }, [
      link('s1', { attached: { revision: 3, digest } }),
      link('s2', { contextId: other })
    ])
    useSessionsStore().sessions = [
      session({ id: 's1', kind: 'native', providerId: 'codex', status: 'free', cwd: '/repo', lastActivity: 2 }),
      session({ id: 's2', kind: 'native', providerId: 'codex', status: 'free', cwd: '/repo', title: 'Fremd' })
    ]
    await store.load()
    await flushPromises()
    const rows = wrapper.findAll('li')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.get('b').text()).toBe('Neuer Chat')
    expect(rows[0]!.text()).toContain('Kontext angehängt · V3')
    const shown = vi.spyOn(useRightSidebarStore(), 'showSession').mockResolvedValue()
    await rows[0]!.get('.row').trigger('click')
    expect(shown).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }))
    expect(api.native.start).not.toHaveBeenCalled()
  })

  it('ohne zugehörige Session ein Wort statt einer leeren Liste', async () => {
    const { wrapper, store } = mountWith(WorkContextSessions, { id }, [])
    await store.load()
    await flushPromises()
    expect(wrapper.get('.none').text()).toBe('Noch keine Sessions zu diesem Arbeitsstand')
  })
})
