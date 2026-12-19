import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import type { SectionRight } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import type { SessionLink } from '@src/shared/work-contexts/session-links'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'

// Der erste Auftrag mit Grundkontext (M15, Ticket 58; Clickdummy Weg 03, D22, D54).

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const other = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const base = {
  sessionId,
  providerId: 'fake',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
}
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const initial = v.parse(conversation, { snapshot: base, history: [] })
const running = v.parse(conversation, {
  snapshot: { ...base, phase: 'active', runId: 'run', config, pending: [], sequence: 1 },
  history: [{ commandId: '1', prompt: 'Start', events: [] }]
})
const goal = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'goal', text: 'Git-Leiste bauen' }
const layouts = [{ section: 'goal', kind: 'goal' as const, name: 'Ziel', hidden: false, base: true }]
const rights: SectionRight[] = [{ section: 'goal', role: 'read', confirm: false, export: true }]
const attached = { revision: 3, digest: baseDigest(baseContext([goal], layouts, rights)) }
const link: SessionLink = {
  session: sessionId,
  contextId: id,
  origin: true,
  role: 'target',
  attached,
  instance: 'fake',
  account: 'local',
  created: 1,
  updated: 1
}

const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})
async function open(links: SessionLink[]) {
  const start = vi.fn().mockResolvedValue({ value: running })
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId: initial.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value: initial }),
        start,
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only'],
            features: { stream: 'confirmed', attachments: 'confirmed' },
            version: '1'
          }
        })
      },
      workContexts: {
        sessions: vi.fn().mockResolvedValue({ value: { links, uses: [] } }),
        read: () =>
          Promise.resolve({
            value: {
              id,
              projectId: 'p',
              title: 'Git-Leiste',
              revision: 3,
              created: 1,
              updated: 1,
              entries: [goal],
              conflicts: []
            }
          }),
        structure: () => Promise.resolve({ value: layouts }),
        access: () => Promise.resolve({ value: { sections: rights, grants: [] } })
      }
    }
  })
  mounts.push(result.wrapper)
  const store = useWorkContextSessionsStore(result.pinia)
  await store.load()
  await flushPromises()
  return { ...result, start, store }
}

it('„Mit Kontext senden“ übergibt die bestätigte Fassung genau mit dem ersten Auftrag', async () => {
  const { wrapper, start } = await open([link])
  const field = wrapper.get('textarea')
  await field.setValue('Los')
  await flushPromises()
  expect(wrapper.get('.send').attributes('aria-label')).toBe('Mit Kontext senden')
  expect(start).not.toHaveBeenCalled()
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).toHaveBeenCalledOnce()
  expect(start.mock.calls[0]?.[0]).toMatchObject({ prompt: 'Los', workContext: { id, ...attached } })
})

it('ohne Anhang heißt es „Senden“ und der Auftrag geht ohne Kontext', async () => {
  const { wrapper, start } = await open([])
  const field = wrapper.get('textarea')
  await field.setValue('Los')
  await flushPromises()
  expect(wrapper.get('.send').attributes('aria-label')).not.toBe('Mit Kontext senden')
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start.mock.calls[0]?.[0].workContext).toBeUndefined()
})

it('eine offene Wahl hält den Versand an, bis gewählt oder ohne Kontext weitergemacht wird', async () => {
  const { wrapper, start, store } = await open([])
  await store.begin(sessionId, { kind: 'tie', ids: [id, other], reason: 'recent' })
  const field = wrapper.get('textarea')
  await field.setValue('Los')
  await flushPromises()
  expect(wrapper.get('.send').attributes('disabled')).toBeDefined()
  await field.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
})
