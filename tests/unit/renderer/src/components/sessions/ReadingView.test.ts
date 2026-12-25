import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { HistoryEntry, OpenQuestion, Session } from '@src/shared/session'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import QuitQuestionDialog from '@src/renderer/src/components/dialogs/QuitQuestionDialog.vue'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import ReadingView from '@src/renderer/src/components/sessions/ReadingView.vue'
import { FURTHER, twoAccounts } from '../../accounts.testutil'
import { sid } from '@tests/fakes/session-id'

// Der Arbeits-Thread stellt Markdown dar; hier antwortet er nur auf Wunsch, mit dem Text in <em>.
const worker = vi.hoisted(() => ({ on: false }))
vi.mock('@src/renderer/src/preview/renderer', () => ({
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

const HEAD = { SessionHeader: true, SubagentStrip: true }

async function open(
  entries: HistoryEntry[] | Error,
  props: Record<string, unknown> = {},
  fields = {},
  stubs: Record<string, boolean> = HEAD
) {
  const mounted = mountWithApp(ReadingView, {
    props: { sessionId: sid('s1'), sessions: [session({ id: 's1', ...fields })], ...props },
    api: {
      sessions: {
        history: entries instanceof Error ? vi.fn().mockRejectedValue(entries) : vi.fn().mockResolvedValue(entries)
      }
    },
    stubs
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
    expect(messages[0]!.classes()).toContain('user')
    expect(messages[0]!.get('.message-body').classes()).toContain('plain')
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
      props: { sessionId: sid('s1'), sessions: [session({ id: 's1' })] },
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

  describe('Streifen und Hinweise', () => {
    it('sagt unten, dass man nur liest und wo die Session läuft', async () => {
      const places = [
        [{ location: 'terminal' }, 'Im Terminal'],
        [{ location: 'terminal', hostApp: 'vscode' }, 'In VS Code'],
        [{ location: 'terminal', hostApp: 'desktop' }, 'In der Claude-Desktop-App'],
        [{ location: 'background' }, 'Im Hintergrund'],
        [{ location: 'nowhere', status: 'ended' }, 'Beendet']
      ] as const
      for (const [fields, place] of places) {
        const { wrapper } = await open(history, {}, fields)
        expect(wrapper.get('.dock b').text()).toBe('Nur lesen')
        expect(wrapper.get('.dock .place').text()).toBe(place)
        expect(wrapper.get('.dock').attributes('aria-label')).toBe('Nur lesen')
      }
    })

    it('bietet „Übernehmen“ nur bei Claude im Terminal an, genau einmal in der ganzen Ansicht', async () => {
      const count = async (fields: object) => {
        const { wrapper } = await open(history, {}, fields, { SubagentStrip: true })
        return wrapper.findAll('button').filter((button) => button.text() === 'Übernehmen').length
      }
      expect(await count({ location: 'terminal' })).toBe(1)
      expect(await count({ location: 'terminal', hostApp: 'vscode' })).toBe(0)
      expect(await count({ location: 'background' })).toBe(0)
      expect(await count({ location: 'nowhere', status: 'ended' })).toBe(0)
    })

    it('sagt nicht „Kopiert“, wenn der Hauptprozess nichts kopiert hat (reliability/06)', async () => {
      const { wrapper, api } = await open(history, {}, { location: 'terminal' })
      api.clipboard.writeText.mockResolvedValue({ ok: false })
      await wrapper.get('.dock button').trigger('click')
      await flushPromises()
      expect(api.clipboard.writeText).toHaveBeenCalledWith('/bg')
      expect(wrapper.find('.dock [role="status"]').exists()).toBe(false)
      expect(wrapper.get('.dock .place').text()).toBe('Im Terminal')
    })

    it('kopiert `/bg` über den Vertrag und sagt es im selben Streifen (architecture/15)', async () => {
      const { wrapper, api } = await open(history, {}, { location: 'terminal' })
      api.clipboard.writeText.mockResolvedValue({ ok: true })
      await wrapper.get('.dock button').trigger('click')
      await flushPromises()
      expect(api.clipboard.writeText).toHaveBeenCalledWith('/bg')
      expect(wrapper.get('.dock [role="status"]').text()).toBe('/bg Kopiert. Füge es im Terminal ein.')
    })

    it('meldet das Kopieren nicht mehr, sobald die Session übernommen ist oder eine andere dasteht', async () => {
      const { wrapper, api } = await open(history, {}, { location: 'terminal' })
      api.clipboard.writeText.mockResolvedValue({ ok: true })
      await wrapper.get('.dock button').trigger('click')
      await flushPromises()
      await wrapper.setProps({ sessions: [session({ id: 's1', location: 'background' })] })
      expect(wrapper.get('.dock .place').text()).toBe('Im Hintergrund')
      await wrapper.setProps({ sessionId: sid('s2'), sessions: [session({ id: 's2', location: 'terminal' })] })
      expect(wrapper.get('.dock .place').text()).toBe('Im Terminal')
    })

    it('zeigt bei einer beendeten Session „Fortsetzen“ genau einmal, unten, als Hauptknopf', async () => {
      const ended = { status: 'ended', location: 'nowhere' }
      const { wrapper, api } = await open(history, {}, ended, { SubagentStrip: true })
      api.sessions.resume.mockResolvedValue({ outcome: 'resumed' })
      const buttons = wrapper.findAll('button').filter((button) => button.text() === 'Fortsetzen')
      expect(buttons).toHaveLength(1)
      expect(buttons[0]!.element.closest('.dock')).not.toBeNull()
      expect(buttons[0]!.classes()).toContain('primary')
      await buttons[0]!.trigger('click')
      expect(api.sessions.resume).toHaveBeenCalledWith('s1')
    })

    it('bietet bei einer beendeten Session aus einem entfernten Worktree kein „Fortsetzen“ an', async () => {
      const { wrapper } = await open(history, {}, { status: 'ended', location: 'nowhere', worktreeRemoved: true })
      expect(wrapper.get('.dock .place').text()).toBe('Beendet')
      const buttons = wrapper.findAll('.dock button')
      expect(buttons.map((button) => button.text())).toEqual(['In neuem Chat fortsetzen'])
      expect(buttons[0]!.classes()).toContain('primary')
    })

    it('hat am Ende des Verlaufs keine Statuszeile; der Status steht im Kopf', async () => {
      const { wrapper } = await open(history, {}, { status: 'needs-you' })
      expect(wrapper.get('.chat').element.lastElementChild!.classList).toContain('message')
      expect(wrapper.get('.chat').text()).not.toContain('braucht dich')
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
      useTerminalsStore(pinia).resumeFailures.set(sid('s1'), { kind: 'cli-failed', message: 'Kein Platz' })
      await flushPromises()
      expect(wrapper.get('p.banner[role="alert"]').text()).toBe('Fortsetzen nicht möglich: Kein Platz')
    })
  })

  describe('Offene Frage (remote-control/06)', () => {
    const steuer = {
      question: 'Welchen **Steuersatz** <b>bekommen</b> sie?',
      options: [{ label: '19 %', description: 'Der Regelsatz' }, { label: '7 %' }]
    }
    const call = (questions?: OpenQuestion[]): HistoryEntry => ({
      kind: 'tool',
      name: 'AskUserQuestion',
      subagent: false,
      questions
    })
    const asked = [...history, call([steuer])]
    const waits = { status: 'needs-you', waitingFor: 'input needed', location: 'terminal' }
    const row = (fields: object) => ({ sessions: [session({ id: 's1', ...waits, ...fields } as Partial<Session>)] })

    it('steht mit ihren Antworten am Ende, nur als Text und ohne Eingabe', async () => {
      worker.on = true
      const { wrapper } = await open(asked, {}, waits)
      const card = wrapper.get('.chat > :last-child')
      expect(card.get('h2').text()).toBe('Frage')
      expect(card.get('.question').text()).toBe(steuer.question)
      expect(card.findAll('li').map((item) => item.text().replace(/\s+/g, ' '))).toEqual(['19 % Der Regelsatz', '7 %'])
      expect(card.get('.there').text()).toBe('Antworte dort, wo sie läuft.')
      expect(card.find('input, button, textarea, b').exists()).toBe(false)
      expect(wrapper.find('.chat .tool').exists()).toBe(false)
    })

    it('zeigt mehrere Fragen auf einmal', async () => {
      const { wrapper } = await open([...history, call([steuer, { question: 'Wann?', options: [] }])], {}, waits)
      expect(wrapper.get('.waiting h2').text()).toBe('Fragen')
      expect(wrapper.findAll('.waiting .question').map((item) => item.text())).toEqual([steuer.question, 'Wann?'])
    })

    it('verschwindet mit der Antwort und mit dem Ende des Wartens', async () => {
      const { wrapper, api } = await open(asked, {}, waits)
      await wrapper.setProps(row({ status: 'running' }))
      expect(wrapper.find('.waiting').exists()).toBe(false)
      expect(wrapper.get('.chat .tool').text()).toContain('AskUserQuestion')
      await wrapper.setProps(row({}))
      expect(wrapper.find('.waiting .question').exists()).toBe(true)
      api.sessions.history.mockResolvedValue([...history, call()])
      await wrapper.setProps(row({ lastActivity: 9 }))
      await flushPromises()
      expect(wrapper.find('.waiting .question').exists()).toBe(false)
    })

    it('zeigt ohne Frage im Transkript nur den Grund', async () => {
      const { wrapper } = await open([...history, call()], {}, { ...waits, waitingFor: 'permission prompt' })
      expect(wrapper.get('.waiting h2').text()).toBe('wartet auf deine Erlaubnis')
      expect(wrapper.find('.waiting .question').exists()).toBe(false)
      expect(wrapper.get('.waiting .there').text()).toBe('Antworte dort, wo sie läuft.')
    })

    it('verlangt bei erreichtem Limit keine Antwort', async () => {
      const { wrapper } = await open([...history, call()], {}, { ...waits, waitingFor: 'rate-limited' })
      expect(wrapper.get('.waiting h2').text()).toContain('Limit')
      expect(wrapper.find('.waiting .there').exists()).toBe(false)
    })

    it('rollt zur Karte, wenn man am Ende steht, und lässt den Leser weiter oben stehen', async () => {
      const { wrapper } = await open(asked, {}, { ...waits, status: 'running' })
      const chat = wrapper.get('.chat').element
      let height = 1000
      Object.defineProperties(chat, {
        clientHeight: { value: 400 },
        scrollHeight: { get: () => height }
      })
      const appear = async (from: number) => {
        await wrapper.setProps(row({ status: 'running' }))
        await flushPromises()
        height = 1000
        chat.scrollTop = from
        const shown = wrapper.setProps(row({}))
        // Der Beobachter liest vor dem Zeichnen; danach ist der Verlauf um die Karte höher.
        queueMicrotask(() => (height = 1300))
        await shown
        await flushPromises()
        return chat.scrollTop
      }
      expect(await appear(600)).toBe(1300)
      expect(await appear(200)).toBe(200)
    })
  })

  describe('Esc', () => {
    it('geht zurück, auch in der geteilten Ansicht; Esc schließt nie ein Feld (app-rahmen/41)', async () => {
      const first = await open(history)
      press('Escape')
      expect(first.wrapper.emitted('back')).toHaveLength(1)
      first.wrapper.unmount()

      const second = await open(history, { pane: 'p2' })
      press('Escape')
      expect(second.wrapper.emitted('back')).toHaveLength(1)
      expect(second.wrapper.emitted()).not.toHaveProperty('close')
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

it('nennt in der Fußzeile das Konto, nur wenn der Anbieter mehr als eines hat (mehrere-konten/14)', async () => {
  const { wrapper } = await open(history, {}, { account: FURTHER })
  expect(wrapper.find('.session-footer .account').exists()).toBe(false)
  useAccountsStore().accounts = twoAccounts
  await flushPromises()
  const account = wrapper.get('.session-footer .account')
  expect(account.text()).toBe('Konto: Arbeit')
  expect(account.attributes('title')).toBe('Konto: Arbeit')
  expect(wrapper.html()).not.toContain(FURTHER)
})
