import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { parse } from 'valibot'
import { afterEach, describe, expect, it } from 'vitest'
import NativeContextTransmitted from '@src/renderer/src/components/sessions/NativeContextTransmitted.vue'
import NativeContextUsage from '@src/renderer/src/components/sessions/NativeContextUsage.vue'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import type { SessionLinks } from '@src/shared/work-contexts/session-links'
import type { SourcesView } from '@src/shared/work-contexts/sources'
import { mountWithApp } from '@tests/unit/mount'

// Übermittelte Fassungen im Kontext-Popover (M15, Ticket 65).

let mounted: { unmount(): void }[] = []
afterEach(() => {
  mounted.forEach((wrapper) => wrapper.unmount())
  mounted = []
})

const session = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const base = 'b0000000-0000-4000-8000-000000000001'
const atlas = 'b0000000-0000-4000-8000-000000000002'
const project = 'a0000000-0000-4000-8000-000000000001'
const summary = (revision: number) => ({
  id: base,
  projectId: project,
  title: 'App-Architektur',
  revision,
  updated: 1,
  created: 1
})

const links = (outcome: 'sent' | 'unclear'): SessionLinks => ({
  links: [
    {
      session,
      contextId: base,
      origin: true,
      role: 'target',
      instance: 'claude',
      account: 'konto',
      created: 1,
      updated: 1
    }
  ],
  uses: [{ session, contextId: base, revision: 2, commandId: 'c1', outcome, at: 10 }]
})
const sources = (grant: 'live' | 'revoked'): SourcesView => ({
  candidates: [],
  sources: [
    {
      session,
      contextId: atlas,
      projectId: project,
      project: '/atlas',
      foreign: true,
      title: 'Atlas',
      state: 'active',
      current: 5,
      mode: 'dynamic',
      grant,
      created: 1,
      updated: 1
    }
  ],
  uses: [
    { session, contextId: atlas, revision: 3, sections: ['geheim', 'plan'], commandId: 'c1', outcome: 'sent', at: 10 },
    { session, contextId: atlas, revision: 4, sections: ['plan'], commandId: 'c2', outcome: 'pending', at: 20 }
  ]
})

async function transmitted(outcome: 'sent' | 'unclear' = 'sent', grant: 'live' | 'revoked' = 'live') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const { wrapper, api } = mountWithApp(NativeContextTransmitted, {
    pinia,
    props: { sessionId: session },
    api: {
      workContexts: { list: () => Promise.resolve({ value: [summary(4)] }) },
      workContextSources: { list: () => Promise.resolve({ value: sources(grant) }) }
    } as never
  })
  mounted.push(wrapper)
  const store = useWorkContextSessionsStore()
  store.links = links(outcome).links
  store.uses = links(outcome).uses
  await flushPromises()
  return { wrapper, api }
}
const items = (wrapper: Awaited<ReturnType<typeof transmitted>>['wrapper'], group: string) =>
  wrapper.findAll(`[data-group="${group}"] li`).map((item) =>
    item
      .findAll('b, .line, .consumption, .amount')
      .map((part) => part.text().replace(/\s+/g, ' '))
      .join(' | ')
  )

describe('Übermittelte Fassungen im Kontext-Popover (Ticket 65)', () => {
  it('trennt Grundkontext und Nachgeladenes und behält die verwendete Fassung bei neuerer Quelle', async () => {
    const { wrapper, api } = await transmitted()
    expect(api.workContextSources.list).toHaveBeenCalledWith({ session })
    expect(wrapper.findAll('h3').map((one) => one.text())).toEqual(['Grundkontext', 'Nachgeladen'])
    expect(items(wrapper, 'base')[0]).toMatch(
      /^App-Architektur \| V2 · Übermittelt · Neuere Fassung V4 \| Übermittelt ?Unbekannt ?Belegt ?Unbekannt ?Abgerechnet ?Unbekannt \| /
    )
    const [loaded, ...rest] = items(wrapper, 'loaded')
    expect(rest).toEqual([])
    expect(loaded).toMatch(
      /^Atlas \| V3 · Übermittelt · 2 Abschnitte · Neuere Fassung V5 \| Übermittelt ?Unbekannt ?Belegt ?Unbekannt ?Abgerechnet ?Unbekannt \| /
    )
    expect(wrapper.text()).not.toMatch(/geheim|plan|Kosten|Abrechnung|≠/)
    // Drei benannte Werte nebeneinander, keiner aus einem anderen errechnet (S-48, 65.2).
    expect(wrapper.findAll('[data-group="base"] dt').map((one) => one.text())).toEqual([
      'Übermittelt',
      'Belegt',
      'Abgerechnet'
    ])
  })

  it('nennt eine ungewisse Übermittlung nie übermittelt', async () => {
    const { wrapper } = await transmitted('unclear')
    expect(items(wrapper, 'base')[0]).toContain('V2 · Übermittlung ungewiss')
    expect(wrapper.get('[data-group="base"] .line').text()).not.toContain('Übermittelt')
    expect(wrapper.get('[data-group="base"] [data-value="transmitted"]').text()).toBe('Unbekannt')
  })

  it('zeigt nach Widerruf nur Fassung und Wort', async () => {
    const { wrapper } = await transmitted('sent', 'revoked')
    expect(items(wrapper, 'loaded')[0]).toContain(
      'V3 · Übermittelt · 2 Abschnitte · Neuere Fassung V5 · Freigabe widerrufen'
    )
    expect(wrapper.text()).not.toContain('geheim')
  })

  it('zeigt ohne Verwendung nichts', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const { wrapper } = mountWithApp(NativeContextTransmitted, {
      pinia,
      props: { sessionId: session },
      api: {
        workContextSources: { list: () => Promise.resolve({ value: { sources: [], uses: [], candidates: [] } }) }
      } as never
    })
    mounted.push(wrapper)
    await flushPromises()
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('lässt nach Modellwechsel die Belegung unbekannt und die Übermittlung als vergangene Tatsache stehen', async () => {
    const { wrapper } = await transmitted()
    const snapshot = parse(nativeSnapshot, {
      sessionId: session,
      providerId: 'claude',
      accountId: 'konto',
      threadId: 'thread',
      sequence: 3,
      phase: 'free',
      lastRun: {
        runId: 'run',
        config: { cwd: '/repo', model: 'gross', effort: null, profile: 'read-only' },
        result: { kind: 'completed' }
      },
      contextUsage: { used: 72000, limit: 100000, origin: 'reported', model: 'gross', current: true }
    })
    const draft = { ...newDraft(), options: { model: 'klein', effort: null, profile: 'read-only' as const } }
    const usage = mountWithApp(NativeContextUsage, { pinia: createPinia(), props: { snapshot, draft } }).wrapper
    mounted.push(usage)
    expect(usage.get('.origin').text()).toBe('Unbekannt')
    expect(usage.text()).not.toContain('72.000')
    expect(items(wrapper, 'base')[0]).toContain('V2 · Übermittelt')
    expect(wrapper.text()).not.toMatch(/Gemeldet|Im Kontext|%/)
  })
})
