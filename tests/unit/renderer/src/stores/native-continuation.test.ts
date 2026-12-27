import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { parse } from 'valibot'
import { useFakeApi } from '../../../api-module'
import { createFakeApi, type FakeApi } from '../../../fake-api'
import { session } from '@tests/unit/builders'
import { contract } from '@src/shared/contract'
import type { SessionId } from '@src/shared/brands'
import { conversation } from '@src/shared/contract/native'
import type { Continuation } from '@src/shared/work-contexts/continuations'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useNativeContinuationStore } from '@src/renderer/src/stores/native-continuation'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'

const opened = '0b2bcfa8-161a-4896-ae95-df56a14b722f' as SessionId
const source = '0b2bcfa8-161a-4896-ae95-df56a14b7200'
const contextId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const derivationId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const chat = session({ id: opened, kind: 'native', providerId: 'codex', status: 'free', cwd: '/umgebung' })
const basis = { contextId, revision: 2, sections: ['goal'], digest: '0123456789abcdef' }
const bound: Continuation = {
  session: opened,
  source,
  contextId,
  derivationId,
  digest: '0123456789abcdef',
  text: 'Weiter',
  created: 1
}

let api: FakeApi
let list: Continuation[]
beforeEach(() => {
  api = useFakeApi(createFakeApi({ host: { id: 'linux' } }))
  setActivePinia(createPinia())
  list = []
  api.answer(contract.native.folders, () => ({ value: [{ key: 'f1', path: '/umgebung', busy: false }] }))
  api.answer(contract.native.open, () => ({
    value: parse(conversation, {
      snapshot: {
        phase: 'free',
        sessionId: opened,
        providerId: 'codex',
        accountId: 'one',
        threadId: opened,
        sequence: 0,
        lastRun: null
      },
      history: []
    })
  }))
  api.answer(contract.native.overview, () => ({ revision: 1, sessions: [chat] }))
  api.answer(contract.workContexts.sessions, () => ({ value: { links: [], uses: [] } }))
  api.answer(contract.workContexts.attachSession, () => ({ value: true }))
  api.answer(contract.workContextContinuations.list, () => ({ value: list }))
  api.answer(contract.workContextContinuations.bind, () => {
    list = [bound]
    return { value: true }
  })
})

function prepared() {
  const shown = vi.spyOn(useRightSidebarStore(), 'showSession').mockResolvedValue()
  return { store: useNativeContinuationStore(), shown }
}
const request = { source, instance: 'codex', cwd: '/umgebung', text: 'Weiter', context: { id: contextId, basis } }

describe('Fortsetzung in einem neuen Chat (Ticket 70)', () => {
  it('öffnet einen Chat ohne Auftrag, macht den Stand zum Schreibziel ohne Anhang und bindet den Text', async () => {
    const { store, shown } = prepared()
    expect(await store.open(request)).toEqual({ session: opened })
    expect(api.native.open).toHaveBeenCalledWith({ providerId: 'codex', folder: 'f1' })
    expect(api.native.start).not.toHaveBeenCalled()
    expect(api.workContexts.attachSession).toHaveBeenCalledWith({ contextId, session: opened, origin: true })
    expect(api.workContextContinuations.bind).toHaveBeenCalledWith({
      id: contextId,
      session: opened,
      source,
      text: 'Weiter',
      basis
    })
    expect(store.of(opened)).toEqual(bound)
    // Der Text steht in der Bindung, nicht zusätzlich im Eingabefeld.
    expect(useNativeChatStore().existing(opened)?.text ?? '').toBe('')
    expect(shown).toHaveBeenCalledWith(chat)
  })

  it('legt ohne Arbeitsstand nur den Text ins Eingabefeld', async () => {
    const { store } = prepared()
    expect(await store.open({ ...request, context: undefined })).toEqual({ session: opened })
    expect(api.workContextContinuations.bind).not.toHaveBeenCalled()
    expect(api.workContexts.attachSession).not.toHaveBeenCalled()
    expect(useNativeChatStore().draftFor(opened).text).toBe('Weiter')
    // Gesichert, damit der Entwurf einen Neustart übersteht; gesendet wird nichts.
    expect(api.native.saveDraft).toHaveBeenCalledWith({
      sessionId: opened,
      previous: null,
      draft: expect.objectContaining({ text: 'Weiter', items: [] })
    })
    expect(api.native.start).not.toHaveBeenCalled()
  })

  it('meldet einen nicht geöffneten Chat und eine gescheiterte Bindung getrennt', async () => {
    const { store, shown } = prepared()
    api.answer(contract.workContextContinuations.bind, () => ({ reason: 'stale' }))
    expect(await store.open(request)).toEqual({ failure: 'bind', session: opened })
    expect(shown).not.toHaveBeenCalled()
    api.answer(contract.native.folders, () => ({ value: [] }))
    expect(await store.open(request)).toEqual({ failure: 'open' })
  })

  it('liest nach einem Versandversuch Ausgang oder Sperre neu', async () => {
    list = [bound]
    const { store } = prepared()
    await store.load()
    list = [{ ...bound, blocked: 'revoked' }]
    expect(await store.after(opened, () => Promise.resolve({ reason: 'wrong-request' }))).toEqual({
      reason: 'wrong-request'
    })
    expect(store.of(opened)?.blocked).toBe('revoked')
    // Gesperrt: kein weiterer Versuch erreicht den Hauptprozess, bis neu geprüft oder entfernt ist.
    const send = vi.fn()
    expect(await store.after(opened, send)).toEqual({ reason: 'wrong-request' })
    expect(send).not.toHaveBeenCalled()
    expect(await store.drop(opened)).toBe(false)
  })

  it('hält nach ungewisser Übermittlung den nächsten Auftrag an, bis neu geprüft oder entfernt ist', async () => {
    list = [{ ...bound, outcome: 'unclear' }]
    const { store } = prepared()
    await store.load()
    const send = vi.fn()
    expect(await store.after(opened, send)).toEqual({ reason: 'wrong-request' })
    expect(send).not.toHaveBeenCalled()
    list = [{ ...bound, outcome: 'sent' }]
    await store.load()
    send.mockResolvedValue({ value: true })
    expect(await store.after(opened, send)).toEqual({ value: true })
  })
})

describe('Beobachten der Übergaben (Ticket 70)', () => {
  it('liest die Übergaben beim Start, nach jeder Übergabe und nach geänderten Sessions der Stände', async () => {
    const store = useNativeContinuationStore()
    store.follow()
    const lists = () => vi.mocked(api.workContextContinuations.list).mock.calls.length
    await vi.waitFor(() => expect(lists()).toBe(1))
    list = [bound]
    api.emit('workContextContinuations.changed', { session: opened, at: 1 })
    await vi.waitFor(() => expect(store.of(opened)).toEqual(bound))
    api.emit('workContexts.sessionsChanged', { at: 1 })
    await vi.waitFor(() => expect(lists()).toBe(3))
  })
})
