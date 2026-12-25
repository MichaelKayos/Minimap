/** Der Stand des mitgelieferten Agenten im Chat (agents-actors-and-personas/71, REL-4) und sein Name daneben (REL-7). */
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InboxAgentWork from '@src/renderer/src/components/agent-inbox/InboxAgentWork.vue'
import InboxReadingPane from '@src/renderer/src/components/agent-inbox/InboxReadingPane.vue'
import InboxThreadDetails from '@src/renderer/src/components/agent-inbox/InboxThreadDetails.vue'
import SidebarInboxList from '@src/renderer/src/components/agent-inbox/SidebarInboxList.vue'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxAgents } from '@src/renderer/src/stores/inbox-agents'
import type { Language } from '@src/shared/i18n'
import { SHIPPED_AGENT_ADDRESS, shippedAgentProfile } from '@src/shared/agent-profiles/shipped-agent'
import { minimapAgents, type AgentOverview, type AgentWork } from '@src/shared/contract/minimap-agents'
import { fakeApi } from '@tests/unit/api-module'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'

const asked = { to: [SHIPPED_AGENT_ADDRESS], kind: 'message' as const, expectsResponse: false }
const first = message(1, asked)
const second = message(2, asked)
const chats = snapshot([first, second])
const thread = chats.threads[0]!
const row = { thread, latest: second, unread: 0, questions: 0, invalid: false }

const work = (entry: typeof first, state: AgentWork['state'], fault?: AgentWork['fault']): AgentWork => ({
  chat: thread.id,
  message: entry.id,
  state,
  ...(fault && { fault })
})
const agent = (patch: Partial<AgentOverview> = {}): AgentOverview => ({
  id: 'assistant',
  name: 'Minimap',
  status: 'waiting',
  brain: true,
  ...patch
})
const thinking = agent({ status: 'thinking', work: [work(first, 'running'), work(second, 'queued')] })

async function chat(start: AgentOverview, { stop = vi.fn(), language = 'de' as Language } = {}) {
  const { wrapper, pinia } = mountWithApp(InboxReadingPane, {
    attach: true,
    language,
    props: { row, profiles: [shippedAgentProfile], detailsOpen: false } as never,
    api: { minimapAgents: { stop } }
  })
  fakeApi().answer(minimapAgents.list, () => [start])
  useInboxStore(pinia).follow()
  await flushPromises()
  const under = (entry: typeof first) => wrapper.find(`[data-inbox-message="${entry.id}"] [data-agent-work]`)
  const change = async (next: AgentOverview) => {
    fakeApi().emit('minimapAgents.changed', [next])
    await flushPromises()
  }
  return { wrapper, under, change }
}

beforeEach(() => {
  liveText.value = ''
})

describe('Stand des mitgelieferten Agenten im Chat', () => {
  it('nennt unter jeder Nachricht das Wort: in Arbeit mit „Stoppen“, wartend ohne', async () => {
    const { wrapper, under } = await chat(thinking)
    expect(under(first).text()).toMatch(/^Minimap\s*in Arbeit\s*Stoppen$/)
    expect(under(second).text()).toMatch(/^Minimap\s*wartet$/)
    expect(wrapper.findAll('.live-answer').map((entry) => entry.get('.live-author').text())).toEqual(['Minimap'])
  })

  it('stoppt genau diesen Gedanken, sagt den neuen Stand an und behält den Fokus an der Nachricht', async () => {
    const stop = vi.fn().mockResolvedValue({ ok: true })
    const { wrapper, under, change } = await chat(thinking, { stop })
    const button = under(first).get('button')
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    await button.trigger('click')
    expect(stop).toHaveBeenCalledExactlyOnceWith({ agent: 'assistant', chat: thread.id, message: first.id })
    expect(button.text()).toBe('Stoppt …')
    expect(button.attributes('aria-disabled')).toBe('true')

    await change(agent({ status: 'thinking', work: [work(second, 'running'), work(first, 'canceled')] }))
    expect(under(first).text()).toMatch(/^Minimap\s*abgebrochen$/)
    expect(document.activeElement).toBe(wrapper.get(`[data-inbox-message="${first.id}"]`).element)
    expect(liveText.value).toBe('Minimap · in Arbeit')
    await change(agent())
    expect(under(second).exists()).toBe(false)
  })

  it('sagt, wenn sich ein Gedanke nicht stoppen lässt', async () => {
    const { under } = await chat(thinking, { stop: vi.fn().mockRejectedValue(new Error('weg')) })
    await under(first).get('button').trigger('click')
    await flushPromises()
    expect(under(first).get('[role="status"]').text()).toBe('Aktion fehlgeschlagen')
    expect(under(first).get('button').text()).toBe('Stoppen')
  })

  it.each([
    ['de', 'gescheitert', 'Limit erreicht'],
    ['en', 'failed', 'Limit reached']
  ] as const)('nennt beim Fehlschlag den Grund (%s)', async (language, word, reason) => {
    const { under } = await chat(agent({ work: [work(first, 'failed', 'rate-limited')] }), { language })
    expect(under(first).text()).toContain(word)
    expect(under(first).text()).toContain(reason)
    expect(under(first).find('button').exists()).toBe(false)
  })

  it('lässt eine Nachricht nicht ohne Wort liegen, wenn der Agent ruht', async () => {
    const { under } = await chat(agent({ status: 'journal-unavailable' }))
    expect(under(second).text()).toMatch(/^Minimap\s*angehalten\s*Journal nicht verfügbar$/)
  })

  it.each([
    ['de', 'angehalten', 'Das Journal der Zustellung ist nicht verfügbar. Starte Minimap neu.'],
    ['en', 'halted', 'The delivery journal is unavailable. Restart Minimap.']
  ] as const)('nennt an allem Wartenden, warum die Inbox den Agenten anhält (%s)', async (language, word, reason) => {
    const halted = 'delivery-journal-unavailable' as const
    const { under, change } = await chat(agent({ status: 'halted', halted, work: [work(second, 'queued')] }), {
      language
    })
    for (const entry of [first, second]) {
      expect(under(entry).text()).toContain(word)
      expect(under(entry).text()).toContain(reason)
    }
    // Was schon läuft, geht zu Ende; der Grund gilt nur dem, was wartet.
    await change(agent({ status: 'thinking', halted, work: [work(first, 'running')] }))
    expect(under(first).text()).not.toContain(reason)
    expect(under(second).text()).toContain(reason)
  })

  it.each([
    ['folgt dem Ende, wenn darunter ein Stand dazukommt', 700, 1_040],
    ['bewegt niemanden, der hochgescrollt hat, auch vor dem nächsten Ereignis des Scrollens', 300, 300]
  ])('%s (AGENT-17)', async (_name, top, after) => {
    const { wrapper, change } = await chat(agent())
    const box = wrapper.get('.timeline').element
    vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(300)
    // Jede Zeile eines Agenten macht den Verlauf 20 Pixel höher.
    vi.spyOn(box, 'scrollHeight', 'get').mockImplementation(
      () => 1_000 + 20 * box.querySelectorAll('[data-agent-work]').length
    )
    box.scrollTop = top
    await change(thinking)
    expect(box.scrollTop).toBe(after)
  })

  it('lässt die Stelle stehen, wenn sich der Stand ändert, ohne dass der Verlauf wächst (AGENT-17)', async () => {
    const { wrapper, change } = await chat(agent())
    const box = wrapper.get('.timeline').element
    vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(300)
    vi.spyOn(box, 'scrollHeight', 'get').mockReturnValue(1_000)
    box.scrollTop = 680
    await change(agent({ status: 'brain-failed' }))
    expect(box.scrollTop).toBe(680)
  })

  it('rechnet je Zeile nur die eigene Nachricht, nicht den ganzen Chat (AGENT-18)', async () => {
    let reads = 0
    const others = Array.from({ length: 300 }, (_, index) => {
      const { from, ...other } = message(index + 10, asked)
      return Object.defineProperty(other, 'from', { get: () => ((reads += 1), from) }) as typeof first
    })
    const { wrapper, pinia } = mountWithApp(InboxAgentWork, {
      props: { message: first, thread: { ...thread, messages: [first, ...others] } } as never
    })
    reads = 0
    useInboxAgents(pinia).agents = [thinking]
    await flushPromises()
    expect(wrapper.text()).toMatch(/^Minimap\s*in Arbeit\s*Stoppen$/)
    expect(reads).toBe(0)
  })

  it('zeigt dieselben Aufträge in den Details des Chats', async () => {
    const { wrapper, pinia } = mountWithApp(InboxThreadDetails, {
      props: { row, profiles: [shippedAgentProfile] } as never
    })
    fakeApi().answer(minimapAgents.list, () => [thinking])
    useInboxStore(pinia).follow()
    await flushPromises()
    expect(
      wrapper
        .findAll('.participants')[1]!
        .findAll('li')
        .map((entry) => entry.text())
    ).toEqual([expect.stringMatching(/^Minimap\s*in Arbeit$/), expect.stringMatching(/^Minimap\s*wartet$/)])
  })
})

it('heißt in der Seitenleiste „Minimap“, nicht nach seiner Kennung', async () => {
  const { wrapper, pinia } = mountWithApp(SidebarInboxList)
  fakeApi().answer(minimapAgents.list, () => [agent()])
  const store = useInboxStore(pinia)
  store.follow()
  await flushPromises()
  const reply = message(3, { from: SHIPPED_AGENT_ADDRESS, to: ['human:owner'], kind: 'response' })
  store.snapshot = snapshot([first, reply])
  await flushPromises()
  expect(wrapper.text()).toContain('Minimap: Rückfrage')
  expect(wrapper.text()).not.toContain('assistant')
})
