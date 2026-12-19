import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { destination } from '@src/shared/sessions/native-handoff'
import { targets } from '@src/shared/provider-settings'
import type { SectionRight } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import type { SessionLink } from '@src/shared/work-contexts/session-links'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import NativeHandoff from '@src/renderer/src/components/sessions/NativeHandoff.vue'

// Agentenwechsel mit Arbeitsstand (M15, Ticket 59; D07, D19, D22): Empfänger und Fassung vor der
// Übergabe prüfen, nur die geprüfte Fassung anhängen, ohne Anhang beim Ziel nur als sichtbarer Text.

const snapshot = parse(nativeSnapshot, {
  sessionId: 'ec678d71-042f-4024-ad50-21a833240cd1',
  phase: 'free',
  sequence: 3,
  accountId: 'origin',
  providerId: 'codex',
  threadId: 'source',
  lastRun: null
})
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const goal = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'goal', text: 'Git-Leiste bauen' }
const layouts = [{ section: 'goal', kind: 'goal' as const, name: 'Ziel', hidden: false, base: true }]
const rights: SectionRight[] = [{ section: 'goal', role: 'read', confirm: false, export: true }]
const digest = baseDigest(baseContext([goal], layouts, rights))
const summary = { id, projectId: 'p', title: 'Git-Leiste', revision: 3, created: 1, updated: 1 }
const own: SessionLink = {
  session: snapshot.sessionId,
  contextId: id,
  origin: true,
  role: 'target',
  instance: 'codex',
  account: 'origin',
  created: 1,
  updated: 1
}
const folder = { key: 'root', path: '/repo' }
const link = parse(destination, {
  id: crypto.randomUUID(),
  sessionId: '1c6fd0a3-6d6e-4b52-9d7c-4f8a2b3c4d5e',
  kind: 'native',
  providerId: 'claude',
  name: 'Ziel',
  cwd: folder.path
})

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
  vi.restoreAllMocks()
})

async function setup(attachments = 'confirmed') {
  let revision = 3
  const read = vi.fn(() => Promise.resolve({ value: { ...summary, revision, entries: [goal], conflicts: [] } }))
  const { wrapper, api, pinia } = mountWithApp(NativeHandoff, {
    attach: true,
    language: 'de',
    props: { snapshot, draft: newDraft(), title: 'Test', cwd: '/repo', disabled: false, rows: [], texts: new Map() },
    api: {
      providers: { targets: vi.fn().mockResolvedValue(Object.values(targets)) },
      native: {
        transferInfo: vi.fn().mockResolvedValue({ value: { links: [] } }),
        folders: vi.fn().mockResolvedValue({ value: [{ ...folder, busy: false }] }),
        files: vi.fn().mockResolvedValue({ value: [] }),
        overview: vi.fn().mockResolvedValue({ revision: 1, sessions: [] }),
        saveTransfer: vi.fn().mockResolvedValue({ value: true }),
        transfer: vi.fn().mockResolvedValue({ value: link }),
        connection: vi.fn().mockResolvedValue({ state: 'ready', subscription: true, accountId: 'target' }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only'],
            features: { stream: 'confirmed', attachments },
            version: '1'
          }
        })
      },
      workContexts: {
        list: vi.fn().mockResolvedValue({ value: [summary] }),
        sessions: vi.fn().mockResolvedValue({ value: { links: [own], uses: [] } }),
        read,
        structure: () => Promise.resolve({ value: layouts }),
        access: () => Promise.resolve({ value: { sections: rights, grants: [] } }),
        attachSession: vi.fn().mockResolvedValue({ value: true }),
        grant: vi.fn()
      }
    }
  })
  mounted.push(wrapper)
  await useWorkContextSessionsStore(pinia).load()
  vi.spyOn(useTerminalsStore(pinia), 'openSession').mockResolvedValue(undefined)
  await flushPromises()
  async function prepare(choice = 'native:claude') {
    await wrapper.get('.destination').setValue(choice)
    await wrapper.get('.folder').setValue('root')
    await flushPromises()
    if (!wrapper.get<HTMLTextAreaElement>('textarea').element.value) await wrapper.get('textarea').setValue('Weiter')
    await wrapper.get('.prepare').trigger('click')
    await flushPromises()
  }
  const bump = () => void (revision += 1)
  return { wrapper, api, prepare, bump }
}

it('wählt den Stand der Quelle vor und zeigt Empfänger und Fassung vor der Übergabe', async () => {
  const { wrapper, api, prepare } = await setup()
  expect(wrapper.get<HTMLSelectElement>('.work-context').element.value).toBe(id)
  await prepare()
  expect(wrapper.text()).toContain('Eigenes Konto')
  expect(wrapper.get('.carried summary').text()).toBe('Git-Leiste · V3 · Anhang · Noch nicht gesendet')
  expect(wrapper.get('.carried .context-text').text()).toContain('Git-Leiste bauen')
  // Prüfen allein übergibt und hängt nichts an.
  expect(api.native.transfer).not.toHaveBeenCalled()
  expect(api.workContexts.attachSession).not.toHaveBeenCalled()
  expect(api.native.saveTransfer).toHaveBeenCalledWith(
    expect.objectContaining({ workContext: { id, revision: 3, digest } })
  )
})

it('hängt nach der Bestätigung genau die geprüfte Fassung an den neuen Chat, ohne Freigabe', async () => {
  const { wrapper, api, prepare } = await setup()
  await prepare()
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(api.native.transfer).toHaveBeenCalledOnce()
  expect(api.workContexts.attachSession).toHaveBeenCalledExactlyOnceWith({
    contextId: id,
    session: link.sessionId,
    origin: true,
    attached: { revision: 3, digest }
  })
  expect(api.workContexts.grant).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})

it('übergibt nach einer Änderung des Stands nichts, verlangt neue Prüfung und hängt dann die neue Fassung an', async () => {
  const { wrapper, api, prepare, bump } = await setup()
  await prepare()
  bump()
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toBe('Arbeitsstand geändert. Prüfe die Übergabe erneut.')
  expect(api.native.transfer).not.toHaveBeenCalled()
  expect(api.workContexts.attachSession).not.toHaveBeenCalled()
  expect(wrapper.find('.confirm').exists()).toBe(false)
  // Erneut prüfen zeigt die heutige Fassung; erst sie wird angehängt.
  await wrapper.get('.prepare').trigger('click')
  await flushPromises()
  expect(wrapper.get('.carried summary').text()).toContain('Git-Leiste · V4')
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(api.native.transfer).toHaveBeenCalledOnce()
  expect(api.workContexts.attachSession).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ attached: { revision: 4, digest } })
  )
})

it('ohne Ziel mit Anhang nur als sichtbarer Text, ohne Anhang', async () => {
  const { wrapper, api, prepare } = await setup('unsupported')
  await wrapper.get('.destination').setValue('native:claude')
  await flushPromises()
  expect(wrapper.get('.context-state').text()).toContain('Kein Anhang beim Ziel')
  await wrapper.get('.insert').trigger('click')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toContain('Git-Leiste bauen')
  await prepare()
  expect(wrapper.find('.carried').exists()).toBe(false)
  expect(api.native.saveTransfer.mock.calls[0]?.[0]).not.toHaveProperty('workContext')
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(api.native.transfer.mock.calls[0]?.[0].text).toContain('Git-Leiste bauen')
  expect(api.workContexts.attachSession).not.toHaveBeenCalled()
})

it('eine CLI erhält den Stand nie als Anhang', async () => {
  const { wrapper, api, prepare } = await setup()
  await wrapper.get('.destination').setValue('terminal:codex')
  await flushPromises()
  expect(wrapper.get('.context-state').text()).toContain('Nur als Text')
  await prepare('terminal:codex')
  expect(api.native.saveTransfer.mock.calls[0]?.[0]).not.toHaveProperty('workContext')
})

it('ohne Arbeitsstand bleibt die bisherige Übergabe', async () => {
  const { wrapper, api, prepare } = await setup()
  await wrapper.get('.work-context').setValue('')
  await prepare()
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(api.native.transfer.mock.calls[0]?.[0]).not.toHaveProperty('workContext')
  expect(api.workContexts.attachSession).not.toHaveBeenCalled()
})
