import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../builders'
import { mountWithApp } from '../../../mount'
import type { HistoryEntry } from '../../../../../src/shared/session'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import ReadingView from '../../../../../src/renderer/src/components/ReadingView.vue'

// Der Arbeits-Thread stellt Markdown dar; hier antwortet er nur auf Wunsch, mit dem Text in <em>.
const worker = vi.hoisted(() => ({ on: false }))
vi.mock('../../../../../src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: { kind: string; texts: string[]; uiLanguage: string }, result: unknown) => void) => ({
    render: (job: { kind: string; texts: string[]; uiLanguage: string }) => {
      if (worker.on) done(job, { htmls: job.texts.map((text) => `<em>${text}</em>`) })
    },
    close: vi.fn()
  })
}))

const views: { unmount(): void }[] = []
afterEach(() => {
  for (const view of views.splice(0)) view.unmount()
  worker.on = false
})

const history: HistoryEntry[] = [
  { kind: 'message', role: 'user', text: 'Hallo' },
  { kind: 'message', role: 'assistant', text: 'Guten Tag' }
]

async function open(entries: HistoryEntry[] | Error, props: Record<string, unknown> = {}, fields = {}) {
  const mounted = mountWithApp(ReadingView, {
    props: { sessionId: 's1', sessions: [session({ id: 's1', ...fields })], ...props },
    api: {
      sessions: {
        history: entries instanceof Error ? vi.fn().mockRejectedValue(entries) : vi.fn().mockResolvedValue(entries)
      }
    },
    stubs: { SessionHeader: true, SubagentList: true, TakeOverHint: true }
  })
  views.push(mounted.wrapper)
  await flushPromises()
  return mounted
}

const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))

describe('ReadingView', () => {
  it('lädt den Verlauf der Session und zeigt die Nachrichten als Text', async () => {
    const { wrapper, api } = await open(history)
    expect(api.sessions.history).toHaveBeenCalledWith('s1')
    const messages = wrapper.findAll('.message')
    expect(messages.map((message) => message.get('.author').text())).toEqual(['Du', 'Claude'])
    expect(messages.map((message) => message.get('.message-body').text())).toEqual(['Hallo', 'Guten Tag'])
    expect(messages[0]!.classes()).toEqual(expect.arrayContaining(['user', 'plain']))
  })

  it('zeigt dargestelltes Markdown statt des Textes', async () => {
    worker.on = true
    const { wrapper } = await open(history)
    const view = wrapper.findAllComponents({ name: 'MarkdownView' })
    expect(view).toHaveLength(2)
    expect(view[0]!.html()).toContain('<em>Hallo</em>')
    expect(wrapper.find('.message.plain').exists()).toBe(false)
  })

  it('sagt, wenn es noch keine Nachrichten gibt', async () => {
    const { wrapper } = await open([])
    expect(wrapper.get('.chat p.notice').text()).toBe('Noch keine Nachrichten.')
  })

  it('zeigt vor der Antwort „Verlauf wird geladen …“', () => {
    const mounted = mountWithApp(ReadingView, {
      props: { sessionId: 's1', sessions: [session({ id: 's1' })] },
      api: { sessions: { history: () => new Promise(() => undefined) } },
      stubs: { SessionHeader: true, SubagentList: true }
    })
    views.push(mounted.wrapper)
    expect(mounted.wrapper.get('[role="status"]').text()).toBe('Verlauf wird geladen …')
  })

  it('zeigt, wenn sich der Verlauf nicht laden ließ, den Grund', async () => {
    const { wrapper } = await open(new Error('Kaputt'))
    expect(wrapper.get('.chat .notice').text()).toContain('Der Verlauf ließ sich nicht laden: Kaputt')
  })

  it('lädt neu, wenn die Session aktiv war', async () => {
    const { wrapper, api } = await open(history)
    await wrapper.setProps({ sessions: [session({ id: 's1', lastActivity: 5 })] })
    await flushPromises()
    expect(api.sessions.history).toHaveBeenCalledTimes(2)
  })

  describe('Hinweise', () => {
    it('weist bei einer Session im Terminal aufs Übernehmen mit /bg hin', async () => {
      const { wrapper } = await open(history, {}, { location: 'terminal' })
      expect(wrapper.get('p.banner').text()).toContain('Diese Session läuft in einem Terminal.')
      expect(wrapper.get('p.banner code').text()).toBe('/bg')
    })

    it('sagt bei einer Host-App, dass es kein Übernehmen gibt', async () => {
      const { wrapper } = await open(history, {}, { location: 'terminal', hostApp: 'vscode' })
      expect(wrapper.get('p.banner').text()).toContain('Läuft in VS Code.')
    })

    it('hat sonst keinen Hinweis', async () => {
      const { wrapper } = await open(history, {}, { location: 'background' })
      expect(wrapper.find('p.banner').exists()).toBe(false)
    })

    it('zeigt, warum sich die Session nicht fortsetzen ließ', async () => {
      const { wrapper, pinia } = await open(history)
      useTerminalsStore(pinia).resumeFailures.set('s1', 'Kein Platz')
      await flushPromises()
      expect(wrapper.get('p.banner[role="alert"]').text()).toBe('Fortsetzen nicht möglich: Kein Platz')
    })
  })

  describe('Esc', () => {
    it('geht zurück, in der geteilten Ansicht und in der zweiten Hälfte schließt es nur sie', async () => {
      const first = await open(history)
      press('Escape')
      expect(first.wrapper.emitted('back')).toHaveLength(1)
      first.wrapper.unmount()

      const split = await open(history, { split: true })
      press('Escape')
      expect(split.wrapper.emitted('close')).toHaveLength(1)
      split.wrapper.unmount()

      const second = await open(history, { secondary: true })
      press('Escape')
      expect(second.wrapper.emitted('close')).toHaveLength(1)
      expect(second.wrapper.emitted('back')).toBeUndefined()
    })

    it('gehört dem Dialog darüber und der inaktiven Hälfte nicht', async () => {
      const { wrapper, pinia } = await open(history, { active: false })
      press('Escape')
      expect(wrapper.emitted()).not.toHaveProperty('back')
      await wrapper.setProps({ active: true })
      useTerminalsStore(pinia).searchOpen = true
      press('Escape')
      expect(wrapper.emitted()).not.toHaveProperty('back')
    })
  })
})
