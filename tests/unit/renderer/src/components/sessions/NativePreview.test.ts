import { afterEach, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { emptyGuest } from '@src/shared/browser'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { addEvidence } from '@src/renderer/src/sessions/native-evidence'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useNativePreview } from '@src/renderer/src/stores/native-preview'
import NativePreview from '@src/renderer/src/components/sessions/NativePreview.vue'
import NativeActions from '@src/renderer/src/components/sessions/NativeActions.vue'

const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'claude',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const script = { id: 'dev', command: 'vite', version: 'a' }
const state = {
  scripts: [script],
  cwd: '/local',
  server: 'stopped',
  output: 'http://localhost:3000',
  console: 'Browser'
}
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})
async function setup() {
  const draft = newDraft()
  const preview = vi.fn().mockResolvedValue({ value: state })
  const save = vi.fn().mockResolvedValue(undefined)
  const ctx = mountWithApp(NativePreview, {
    props: { draft, snapshot, disabled: false, title: 'Chat', capabilities: undefined },
    stubs: { GuestSurface: true },
    api: {
      native: { preview },
      browser: {
        restore: vi.fn().mockResolvedValue({ tabs: [], active: 0, draft: null }),
        openTab: vi.fn().mockResolvedValue({ documentEpoch: 1 }),
        save,
        closeTab: vi.fn().mockResolvedValue(undefined)
      }
    }
  })
  const { wrapper, api } = ctx
  mounted.push(wrapper)
  await flushPromises()
  const tabs = useBrowserTabsStore()
  async function open(url = 'http://localhost:3000/') {
    await wrapper.get('input[type=url]').setValue(url)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    if (tabs.active)
      api.emit('browser.snapshotChanged', { seq: 1, guest: { ...emptyGuest(tabs.active.id), url, documentEpoch: 1 } })
    await flushPromises()
  }
  return { wrapper, draft, preview, save, tabs, open }
}
it('startet erst nach Prüfung des Skripts und beendet nur den eigenen Server', async () => {
  const { wrapper, preview } = await setup()
  await wrapper.get('.start-preview').trigger('click')
  expect(preview).toHaveBeenCalledTimes(1)
  preview.mockResolvedValueOnce({ value: { ...state, server: 'running' } })
  await wrapper.get('.confirm-preview').trigger('click')
  await flushPromises()
  expect(preview).toHaveBeenLastCalledWith({
    sessionId: snapshot.sessionId,
    action: { kind: 'start', script, confirmed: true }
  })
  await wrapper.get('.stop-preview').trigger('click')
  await flushPromises()
  expect(preview).toHaveBeenLastCalledWith({ sessionId: snapshot.sessionId, action: { kind: 'stop' } })
})
it('sperrt fremde Adressen, merkt den Prüftab und schreibt keine Studio-Tabs', async () => {
  const { wrapper, save, open, preview, tabs } = await setup()
  await open('https://example.org')
  expect(preview).toHaveBeenCalledTimes(1)
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  await open()
  expect(tabs.active?.check).toBe(true)
  await wrapper.get('select.viewport').setValue('mobile')
  expect(tabs.active?.viewport.preset).toBe('mobile')
  await wrapper.get('.modes button:nth-child(2)').trigger('click')
  expect(tabs.mode).toBe('elements')
  await wrapper.get('.modes button:nth-child(3)').trigger('click')
  expect(tabs.mode).toBe('area')
  await wrapper.get('.back-preview').trigger('click')
  await flushPromises()
  expect(save).not.toHaveBeenCalled()
  expect(useNativePreview().previous(snapshot.sessionId)?.address).toBe('http://localhost:3000/')
  expect(preview).toHaveBeenLastCalledWith({ sessionId: snapshot.sessionId, action: { kind: 'release' } })
})
it('übernimmt nur ausdrücklich gewählte Ausgabe und Rückmeldung in den Entwurf', async () => {
  const { wrapper, draft, open } = await setup()
  await open()
  const logs = wrapper.get('details textarea')
  const el = logs.element
  if (el instanceof HTMLTextAreaElement) el.setSelectionRange(0, 4)
  await logs.trigger('select')
  await wrapper.get('details button').trigger('click')
  await wrapper.get('.feedback').setValue('Prüfen')
  await wrapper.get('.add-preview').trigger('click')
  await flushPromises()
  expect(draft.text).toContain('Prüfen')
  expect(draft.text).toContain('"output":"http"')
  expect(draft.text).not.toContain('Browser')
  expect(wrapper.emitted('close')).toEqual([[true]])
})
it('verwirft alte Dokumente und übernimmt nur Ziele der aktuellen Seite', async () => {
  const { wrapper, draft, tabs, open } = await setup()
  await open()
  const marking = useBrowserMarkingStore()
  const request = { kind: 'elements' as const, seq: 1, tabId: tabs.active!.id, documentEpoch: 0, targets: [] }
  marking.commentRequest = request
  await flushPromises()
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  expect(draft.text).toBe('')
  const rect = { x: 0, y: 0, width: 20, height: 30 }
  const viewport = { width: 400, height: 300 }
  marking.commentRequest = {
    ...request,
    documentEpoch: 1,
    kind: 'area',
    area: rect,
    capture: { captureId: 'sample', documentEpoch: 1, viewport, rect, size: viewport, scale: 1, bytes: 15 }
  }
  await flushPromises()
  expect(draft.text).toBe('')
  marking.commentRequest = { ...request, documentEpoch: 1 }
  await flushPromises()
  expect(draft.text).toContain('localhost')
})
it('verknüpft PNG und Referenz zusammen und behält bei Überlänge den alten Entwurf', () => {
  const draft = newDraft()
  expect(addEvidence(draft, 'Bild', new Uint8Array([12]))).toBe(true)
  expect(draft.references).toEqual([{ kind: 'attachment', name: draft.attachments[0]!.name }])
  expect(addEvidence(draft, 'x'.repeat(1000000))).toBe(false)
  expect(draft.text).toBe('Bild')
})
it('öffnet die Session-Aktionen an der Tastatur und schließt sie mit Escape', async () => {
  const { wrapper } = mountWithApp(NativeActions, {
    props: {
      snapshot,
      disabled: false,
      title: 'Chat',
      draft: newDraft(),
      rows: [],
      texts: new Map(),
      capabilities: undefined
    },
    attach: true
  })
  mounted.push(wrapper)
  await wrapper.get('.session-actions').trigger('keydown', { key: 'ArrowDown' })
  await flushPromises()
  expect(wrapper.findAll('[role=menuitem]')).toHaveLength(4)
  await wrapper.get('[role=menu]').trigger('keydown', { key: 'ArrowDown' })
  await wrapper.get('[role=menu]').trigger('keydown', { key: 'Escape' })
  expect(wrapper.find('[role=menu]').exists()).toBe(false)
})

it('zeigt die abgewiesene Adresse und deaktiviert die Aufnahme nach gesperrter Navigation', async () => {
  const { open, tabs, wrapper } = await setup()
  await open()
  await tabs.load('example.org')
  await flushPromises()
  expect(wrapper.get('.state-card').text()).toContain('example.org')
  expect(wrapper.get('.preview-image').attributes('disabled')).toBeDefined()
})
