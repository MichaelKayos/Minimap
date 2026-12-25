import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { parse } from 'valibot'
import { useFakeApi } from '../../../api-module'
import { createFakeApi, type FakeApi } from '../../../fake-api'
import { session, snapshot, ticket as buildTicket } from '@tests/unit/builders'
import { contract } from '@src/shared/contract'
import { conversation } from '@src/shared/contract/native'
import { targets } from '@src/shared/provider-settings'
import { instanceId } from '@src/shared/sessions/provider-target'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import { settingDefaults } from '@src/shared/settings'
import type { SessionLink } from '@src/shared/work-contexts/session-links'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useNativeQuickStartStore } from '@src/renderer/src/stores/native-quick-start'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkContextAssignmentsStore } from '@src/renderer/src/stores/work-context-assignments'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'

const opened = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const contextId = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const contextB = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const contextA = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f13'
const chat = session({ id: opened, kind: 'native', providerId: 'codex', status: 'free', cwd: '/umgebung' })

let api: FakeApi
let links: SessionLink[]
beforeEach(() => {
  // Pfade im POSIX-Stil: Der Vergleich der Ordner folgt dem Host.
  api = useFakeApi(createFakeApi({ host: { id: 'linux' } }))
  setActivePinia(createPinia())
  links = []
  useEnvironmentStore().environment = { name: 'umgebung', path: '/umgebung' }
  useSettingsStore().values = { ...settingDefaults(), preferredSessionKind: 'native' }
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
  api.answer(contract.workContexts.sessions, () => ({ value: { links, uses: [] } }))
  api.answer(contract.workContexts.read, () => ({ reason: 'storage' }))
  api.answer(contract.workContexts.attachSession, (request) => {
    links = [
      {
        session: request.session,
        contextId: request.contextId,
        origin: request.origin,
        role: 'target',
        instance: 'codex',
        account: 'one',
        created: 1,
        updated: 1
      }
    ]
    return { value: true }
  })
})

function prepared() {
  const sidebar = useRightSidebarStore()
  const shown = vi.spyOn(sidebar, 'showSession').mockResolvedValue()
  return { store: useNativeQuickStartStore(), shown }
}

describe('Nativer Schnellstart rechts ohne Dialog (Ticket 58, D47)', () => {
  it('öffnet bei nativem Standard einen Chat rechts, ohne Auftrag und ohne den Hauptbereich zu wechseln', async () => {
    const view = useViewStore()
    const before = view.view
    const { store, shown } = prepared()
    expect(await store.start()).toBe(true)
    expect(api.native.open).toHaveBeenCalledWith({ providerId: 'codex', folder: 'f1' })
    expect(api.native.start).not.toHaveBeenCalled()
    expect(shown).toHaveBeenCalledWith(expect.objectContaining({ id: opened }))
    expect(view.view).toEqual(before)
  })

  it('öffnet Claude im Standardkonto des Ordners und ohne lesbare Vorgabe nichts (mehrere-konten/08)', async () => {
    const preferences = vi.fn(() => ({
      value: {
        primary: targets.claudeChat,
        folder: null,
        last: null,
        remember: false,
        disabled: [],
        file: null,
        policy: null,
        account: parse(instanceId, 'claude'),
        folderAccount: parse(instanceId, 'claude:arbeit')
      }
    }))
    api.answer(contract.providers.preferences, preferences)
    await useProviderSettingsStore().load()
    const { store } = prepared()
    await store.start()
    expect(api.native.open).toHaveBeenCalledExactlyOnceWith({ providerId: 'claude:arbeit', folder: 'f1' })
    api.answer(contract.providers.preferences, () => ({ reason: 'unavailable' as const }))
    expect(await store.start()).toBe(false)
    expect(api.native.open).toHaveBeenCalledTimes(1)
  })

  it('ein zweiter Klick öffnet keinen zweiten Chat: der eben geöffnete wird wiederverwendet', async () => {
    const { store, shown } = prepared()
    await Promise.all([store.start(), store.start()])
    expect(api.native.open).toHaveBeenCalledTimes(1)
    expect(shown).toHaveBeenCalledTimes(2)
  })

  it('ein ausdrücklich gewählter Stand wird angehängt, nicht gesendet', async () => {
    const { store } = prepared()
    await store.start({ contextId })
    expect(api.workContexts.attachSession).toHaveBeenCalledWith(
      expect.objectContaining({ contextId, session: opened, origin: true })
    )
    expect(api.native.start).not.toHaveBeenCalled()
  })

  it('bei Gleichstand bleibt die Wahl offen und nichts wird angehängt', async () => {
    useWorkContextsStore().contexts = [
      { id: contextId, projectId: 'p', title: 'A', revision: 1, created: 1, updated: 1 },
      { id: contextB, projectId: 'p', title: 'B', revision: 1, created: 1, updated: 1 }
    ]
    api.answer(contract.workContexts.assignments, () => ({ value: [] }))
    const contexts = useWorkContextSessionsStore()
    contexts.uses = [
      { session: 'x', contextId, revision: 1, commandId: 'a', outcome: 'sent', at: 5 },
      { session: 'y', contextId: contextB, revision: 1, commandId: 'b', outcome: 'sent', at: 5 }
    ]
    const { store } = prepared()
    await store.start()
    expect(contexts.composer(opened)).toMatchObject({ kind: 'choice', ids: [contextId, contextB], reason: 'recent' })
    expect(api.workContexts.attachSession).not.toHaveBeenCalled()
  })

  it('Terminal-Standard und ein fehlender Ordner bleiben beim bisherigen Weg', async () => {
    useSettingsStore().values = { ...settingDefaults(), preferredSessionKind: 'terminal' }
    const { store } = prepared()
    expect(await store.start()).toBe(false)
    useSettingsStore().values = { ...settingDefaults(), preferredSessionKind: 'native' }
    api.answer(contract.native.folders, () => ({ value: [] }))
    expect(await store.start({ folder: '/anderswo' })).toBe(false)
    expect(api.native.open).not.toHaveBeenCalled()
  })

  it('ein schon offener leerer Chat am selben Ort wird gezeigt statt neu geöffnet', async () => {
    useSessionsStore().sessions = [chat]
    const { store, shown } = prepared()
    await store.start()
    expect(api.native.open).not.toHaveBeenCalled()
    expect(shown).toHaveBeenCalledWith(chat)
  })

  it('in einem bestehenden Worktree mit genau einem zugeordneten Stand: dort öffnen und ihn anhängen (Ticket 75)', async () => {
    const tree = '/umgebung.worktrees/git'
    api.answer(contract.native.folders, () => ({
      value: [
        { key: 'f1', path: '/umgebung', busy: false },
        { key: 'f2', path: tree, busy: false }
      ]
    }))
    useWorkContextsStore().contexts = [
      { id: contextId, projectId: 'p', title: 'A', revision: 1, created: 1, updated: 1 }
    ]
    useWorkContextAssignmentsStore().rows = [
      {
        contextId,
        checkoutId: '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11',
        path: tree,
        title: 'A',
        state: 'active',
        created: 1,
        status: 'present',
        here: false
      }
    ]
    const { store } = prepared()
    await store.start({ folder: tree })
    expect(api.native.open).toHaveBeenCalledWith({ providerId: 'codex', folder: 'f2' })
    expect(api.workContexts.attachSession).toHaveBeenCalledWith(expect.objectContaining({ contextId }))
  })

  it('von der Prüfseite eines Tickets schlägt er den am Ticket verknüpften Stand vor (D10, 58.4)', async () => {
    useWorkContextsStore().contexts = [
      { id: contextId, projectId: 'p', title: 'A', revision: 1, created: 1, updated: 1 },
      { id: contextB, projectId: 'p', title: 'B', revision: 1, created: 1, updated: 1 }
    ]
    const ref = '.scratch/git/issues/58.md'
    useWorkflowStateStore().snapshot = snapshot({ tickets: [buildTicket({ path: ref, feature: 'git' })] })
    api.answer(contract.workContexts.links, ({ id }) => ({
      value: id === contextB ? [{ id: contextA, kind: 'ticket', ref, created: 1, status: 'current', here: true }] : []
    }))
    await useViewStore().navigate({ type: 'review', path: ref })
    const { store } = prepared()
    await store.start()
    expect(api.workContexts.links).toHaveBeenCalled()
    expect(api.workContexts.attachSession).toHaveBeenCalledWith(expect.objectContaining({ contextId: contextB }))
  })

  it('im Hauptordner ohne zugeordneten Stand: ein Chat ohne Kontext (Ticket 75)', async () => {
    useWorkContextsStore().contexts = [
      { id: contextId, projectId: 'p', title: 'A', revision: 1, created: 1, updated: 1 }
    ]
    const { store } = prepared()
    await store.start()
    expect(api.native.open).toHaveBeenCalledWith({ providerId: 'codex', folder: 'f1' })
    expect(api.workContexts.attachSession).not.toHaveBeenCalled()
    expect(useWorkContextSessionsStore().composer(opened)).toEqual({ kind: 'none' })
  })
})
