import { flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import * as v from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'

import { createPromptSnapshot } from '@src/renderer/src/preview/review-prompt'
import ReviewHandoff from '@src/renderer/src/components/preview/ReviewHandoff.vue'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'

const path = 'Plan.md'
const prompt = 'Bitte prüfen'
const source = 'Plan'
const id = '91dcaaad-82ac-45e8-b56b-f049aa624aa4'
const note = { id, path, status: 'open', kind: 'question', body: 'Warum?' } as const
const item = { note, version: 'v2' }
const base = {
  sessionId: '0b2bcfa8-161a-4896-ae95-df56a14b722f',
  providerId: 'codex',
  accountId: 'local',
  threadId: 'thread',
  sequence: 4,
  lastRun: null,
  phase: 'free'
}
const initial = v.parse(conversation, { snapshot: base, history: [] })
const sessionId = initial.snapshot.sessionId
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const session = {
  id: sessionId,
  kind: 'native',
  providerId: 'codex',
  title: 'Ziel',
  status: 'free',
  cwd: '/repo',
  lastActivity: 0,
  archived: false
} as const

async function setup(question = false) {
  const snapshot = await createPromptSnapshot(path, source, question ? [] : [item])
  const { wrapper, pinia, api } = mountWithApp(ReviewHandoff, { props: { snapshot, prompt, stale: false } })
  const show = vi.spyOn(useSessionPanesStore(pinia), 'openSession').mockResolvedValue()
  const draft = useNativeChatStore(pinia).draftFor(sessionId)
  useSessionsStore(pinia).sessions = [session]
  api.native.overview.mockResolvedValue({ revision: 1, sessions: [session] })
  api.native.connection.mockResolvedValue({ state: 'ready', subscription: true, accountId: initial.snapshot.accountId })
  api.native.list.mockResolvedValue({ value: [initial.snapshot] })
  api.native.snapshot.mockResolvedValue({ value: initial })
  api.native.saveDraft.mockResolvedValue({ value: true })
  api.native.open.mockResolvedValue({ value: initial })
  api.native.capabilities.mockResolvedValue({
    value: {
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['read-only'],
      features: { stream: 'confirmed' },
      version: '1'
    }
  })
  const history = api.preview.markdownHistory
  history.mockResolvedValue({ entries: [] })
  api.preview.reviewNotes.mockResolvedValue({ notes: [item], invalid: 0 })
  api.preview.reviewCurrent.mockResolvedValue(true)
  api.native.start.mockImplementation(async ({ prompt, commandId }) => {
    const run = { runId: 'run', config }
    const event = { ...run, kind: 'started', sequence: 5, sessionId }
    return {
      value: v.parse(conversation, {
        snapshot: { ...base, ...run, phase: 'active', sequence: 5, pending: [] },
        history: [{ commandId, prompt, events: [event] }]
      })
    }
  })
  async function prepare(target = 'native:' + sessionId) {
    await wrapper.get('select').setValue(target)
    const button = wrapper.get('.handoff-submit')
    await Promise.all([button.trigger('click'), button.trigger('click')])
    await flushPromises()
  }
  async function chat() {
    const view = mountWithApp(NativeChat, { props: { sessionId, title: 'Codex', pane: 'p1' }, api, pinia })
    await flushPromises()
    const enter = () => view.wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    const send = async () => {
      await Promise.all([enter(), enter()])
      await flushPromises()
    }
    return { view: view.wrapper, send }
  }
  return { wrapper, pinia, api, draft, show, history, prepare, chat }
}

export { path, prompt, source, id, base, initial, sessionId, config, session, setup }
