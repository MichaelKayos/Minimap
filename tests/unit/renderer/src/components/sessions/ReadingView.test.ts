import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import type { HistoryEntry } from '../../../../../../src/shared/session'
import { useOverlaysStore } from '../../../../../../src/renderer/src/stores/overlays'
import QuitQuestionDialog from '../../../../../../src/renderer/src/components/dialogs/QuitQuestionDialog.vue'
import { useTerminalsStore } from '../../../../../../src/renderer/src/stores/terminals'
import ReadingView from '../../../../../../src/renderer/src/components/sessions/ReadingView.vue'

// Der Arbeits-Thread stellt Markdown dar; hier antwortet er nur auf Wunsch, mit dem Text in <em>.
const worker = vi.hoisted(() => ({ on: false }))
vi.mock('../../../../../../src/renderer/src/preview/renderer', () => ({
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
    stubs: { SessionHeader: true, SubagentStrip: true }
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
      stubs: { SessionHeader: true, SubagentStrip: true }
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
    it('sagt bei einer Session im Terminal, wo sie läuft, und bietet /bg zum Kopieren', async () => {
      const { wrapper } = await open(history, {}, { location: 'terminal' })
      expect(wrapper.get('.handover .place').text()).toBe('Im Terminal')
      expect(wrapper.get('.handover button.copy').text()).toBe('/bg kopieren')
      expect(wrapper.get('.handover summary').text()).toBe('Wie übernehmen?')
    })

    it('sagt nicht „Kopiert“, wenn der Hauptprozess nichts kopiert hat (technik/98)', async () => {
      const { wrapper, api } = await open(history, {}, { location: 'terminal' })
      api.clipboard.writeText.mockResolvedValue({ ok: false })
      await wrapper.get('.handover button.copy').trigger('click')
      await flushPromises()
      expect(api.clipboard.writeText).toHaveBeenCalledWith('/bg')
      expect(wrapper.find('.handover .copy-status').exists()).toBe(false)
    })

    it('kopiert `/bg` über den Vertrag und sagt es (technik/47)', async () => {
      const { wrapper, api } = await open(history, {}, { location: 'terminal' })
      api.clipboard.writeText.mockResolvedValue({ ok: true })
      await wrapper.get('.handover button.copy').trigger('click')
      await flushPromises()
      expect(api.clipboard.writeText).toHaveBeenCalledWith('/bg')
      const status = wrapper.get('.handover .copy-status')
      expect(status.attributes('role')).toBe('status')
      expect(status.text()).toBe('Kopiert. Füge es im Terminal ein.')
    })

    it('sagt bei einer Host-App, dass es kein Übernehmen gibt', async () => {
      const { wrapper } = await open(history, {}, { location: 'terminal', hostApp: 'vscode' })
      expect(wrapper.get('.handover .place').text()).toBe('In VS Code')
      expect(wrapper.find('.handover button.copy').exists()).toBe(false)
      expect(wrapper.get('.handover details').text()).toContain('Übernehmen geht nur aus einem Terminal')
    })

    it('hat sonst keinen Hinweis', async () => {
      const { wrapper } = await open(history, {}, { location: 'background' })
      expect(wrapper.find('.handover').exists()).toBe(false)
    })

    it('zeigt am Ende des Verlaufs den Status und bei braucht dich, worauf sie wartet', async () => {
      const { wrapper } = await open(history, {}, { status: 'needs-you', waitingFor: 'permission prompt' })
      const live = wrapper.get('.chat .live')
      expect(live.classes()).toContain('status-needs-you')
      expect(live.get('.live-word').text()).toBe('braucht dich')
      expect(live.get('.live-detail').text()).toBe('Wartet auf deine Erlaubnis. Antworte dort, wo sie läuft.')
    })

    it('zeigt bei einer beendeten Session keinen Status am Ende', async () => {
      const { wrapper } = await open(history, {}, { status: 'ended' })
      expect(wrapper.find('.chat .live').exists()).toBe(false)
    })

    it('fasst Werkzeug-Aufrufe zwischen Nachrichten zu einer Zeile mit lesbaren Namen zusammen', async () => {
      const { wrapper } = await open([
        history[0]!,
        { kind: 'tool', name: 'mcp__ccd_turn__update_plan', subagent: false },
        { kind: 'tool', name: 'Read', subagent: false },
        { kind: 'tool', name: 'Read', subagent: false },
        history[1]!
      ])
      const tools = wrapper.findAll('.chat .tool')
      expect(tools).toHaveLength(1)
      expect(tools[0]!.text().replace(/\s+/g, ' ')).toBe('3 Werkzeuge Read ×2, update plan')
    })

    it('zeigt, warum sich die Session nicht fortsetzen ließ', async () => {
      const { wrapper, pinia } = await open(history)
      useTerminalsStore(pinia).resumeFailures.set('s1', { kind: 'cli-failed', message: 'Kein Platz' })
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
      useOverlaysStore(pinia).open('search')
      press('Escape')
      expect(wrapper.emitted()).not.toHaveProperty('back')
    })

    it('überlässt Esc einer modalen Rückfrage, die kein Schalter im Store meldet (app-rahmen/34)', async () => {
      const { wrapper, pinia, api } = await open(history)
      const question = {
        requestId: 4,
        message: 'Minimap beenden?',
        detail: 'Sessions arbeiten noch.',
        keep: 'Weiter',
        stop: 'Beenden',
        cancel: 'Abbrechen'
      }
      const quit = mountWithApp(QuitQuestionDialog, { props: { question }, pinia, api, attach: true })
      views.push(quit.wrapper)
      press('Escape')
      expect(wrapper.emitted()).not.toHaveProperty('back')
      expect(wrapper.emitted()).not.toHaveProperty('close')
    })
  })
})
