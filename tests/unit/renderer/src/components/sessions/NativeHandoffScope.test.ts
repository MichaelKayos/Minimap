import data from '@fixtures/native-agent-sessions/data-pilot.json'
import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { destination } from '@src/shared/sessions/native-handoff'
import { nativeBlock, type NativeBlock } from '@src/shared/sessions/native-blocks'
import { targets } from '@src/shared/provider-settings'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import type { BlockRow } from '@src/renderer/src/sessions/native-block-timeline'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'
import NativeHandoff from '@src/renderer/src/components/sessions/NativeHandoff.vue'

const snapshot = parse(nativeSnapshot, {
  sessionId: 'ec678d71-042f-4024-ad50-21a833240cd1',
  phase: 'free',
  sequence: 3,
  accountId: 'origin',
  providerId: 'codex',
  threadId: 'source',
  lastRun: null
})
const folder = { key: 'linked', path: '/tree' }
const link = parse(destination, {
  id: crypto.randomUUID(),
  sessionId: crypto.randomUUID(),
  kind: 'native',
  providerId: 'claude',
  name: 'Ziel',
  cwd: folder.path
})
const envelope = { messageId: 'm-1', author: 'agent', origin: 'provider', status: 'complete', order: 1, version: 1 }
const row = (raw: Record<string, unknown>): BlockRow => ({
  id: String(raw['blockId']),
  kind: 'block',
  sessionId: snapshot.sessionId,
  runId: 'run',
  block: parse(nativeBlock, { ...envelope, ...raw }) as NativeBlock
})
const note = row({ blockId: 'n-1', type: 'markdown', alt: 'Befund', text: 'Befund: Import verliert Spalten' })
const quiz = row({
  blockId: 'q-1',
  type: 'interaction',
  alt: 'Quiz zur Pilotwoche',
  kind: 'quiz',
  interactionId: 'pilot-quiz',
  interactionVersion: 1
})
const blocks: NativeRow[] = [{ kind: 'user', id: 'u1', text: 'Frage' }, note, row(data.pilot), quiz]

/** Der Testempfänger: bestätigt jede Übergabe-ID genau einmal und versendet nichts. */
function testRecipient() {
  const received: { id: string; text: string }[] = []
  const transfer = vi.fn(async (request: { id: string; text: string }) => {
    if (received.some((item) => item.id === request.id)) return { reason: 'busy' as const }
    received.push(request)
    return { value: link }
  })
  return { received, transfer }
}

const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
  vi.restoreAllMocks()
})

async function setup(rows: NativeRow[] = blocks, sequence = 3) {
  const draft = newDraft()
  draft.text = 'Entwurf'
  const recipient = testRecipient()
  const { wrapper, api } = mountWithApp(NativeHandoff, {
    attach: true,
    props: {
      snapshot: { ...snapshot, sequence },
      draft,
      title: 'Test',
      cwd: '/repo',
      disabled: false,
      rows
    },
    api: {
      providers: { targets: vi.fn().mockResolvedValue(Object.values(targets)) },
      native: {
        transferInfo: vi.fn().mockResolvedValue({ value: { links: [] } }),
        folders: vi.fn().mockResolvedValue({ value: [{ ...folder, busy: false }] }),
        files: vi.fn().mockResolvedValue({ value: [] }),
        overview: vi.fn().mockResolvedValue({ revision: 1, sessions: [] }),
        saveTransfer: vi.fn().mockResolvedValue({ value: true }),
        transfer: recipient.transfer,
        connection: vi.fn().mockResolvedValue({ state: 'ready', subscription: true, accountId: 'target' })
      }
    }
  })
  mounted.push(wrapper)
  vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue(undefined)
  await flushPromises()
  async function choose(keys: string[]) {
    await wrapper.get('.destination').setValue('native:claude')
    await wrapper.get('.folder').setValue('linked')
    for (const key of keys) await wrapper.get(`.scope input[value="${key}"]`).setValue(true)
  }
  async function prepare() {
    await wrapper.get('.prepare').trigger('click')
    await flushPromises()
  }
  return { wrapper, api, recipient, draft, choose, prepare }
}

it('bietet Ergebnisse und Belege aus dem Verlauf an, aber kein Quiz', async () => {
  const { wrapper } = await setup()
  const keys = wrapper.findAll('.scope input').map((input) => input.attributes('value'))
  expect(keys).toEqual(['n-1', 'd-1', 'd-1/r-1', 'd-1/r-2', 'd-1/r-3'])
  expect(wrapper.get('.scope').text()).not.toContain('Quiz')
})

it('zeigt nur den gewählten Umfang mit Ziel und Fassung und der Empfänger bestätigt ihn genau einmal', async () => {
  const { wrapper, api, recipient, draft, choose, prepare } = await setup()
  await choose(['n-1', 'd-1/r-3'])
  await prepare()
  const preview = wrapper.get('.chosen').text()
  expect(preview).toContain('Block n-1 · Fassung 1')
  expect(preview).toContain('Quelle: pilot.csv · Revision 9b0d311 · Zeilen 17–19 · Ungeprüft · andere Revision')
  expect(wrapper.text()).toContain('Neuer Chat')
  expect(wrapper.get('pre').text()).toContain('Befund: Import verliert Spalten')
  expect(wrapper.get('pre').text()).not.toContain('Import prüfen')
  expect(wrapper.text()).not.toContain('pilot-quiz')
  expect(recipient.transfer).not.toHaveBeenCalled()
  const confirm = wrapper.get('.confirm')
  await confirm.trigger('click')
  await confirm.trigger('click')
  await flushPromises()
  expect(recipient.transfer).toHaveBeenCalledTimes(1)
  expect(recipient.received).toHaveLength(1)
  const sent = recipient.received[0]!.text
  expect(sent).toContain('Block n-1 · Fassung 1')
  expect(sent).toContain('Nach dem Import fehlt mir der Fokus')
  expect(sent).not.toContain('Leere Felder')
  expect(sent).not.toContain('Quiz')
  expect(api.native.saveTransfer).toHaveBeenCalledTimes(1)
  expect(draft.text).toBe('Entwurf')
})

it('Abbrechen in Formular und Vorschau sendet nichts und lässt Verlauf und Entwurf stehen', async () => {
  const rows = [...blocks]
  const { wrapper, recipient, draft, choose } = await setup(rows)
  await choose(['n-1'])
  await wrapper.findAll('.buttons button')[0]!.trigger('click')
  expect(wrapper.emitted('close')).toHaveLength(1)
  const second = await setup(rows)
  await second.choose(['d-1/r-1'])
  await second.prepare()
  await second.wrapper.findAll('.buttons button')[0]!.trigger('click')
  await flushPromises()
  expect(second.wrapper.emitted('close')).toHaveLength(1)
  expect(recipient.transfer).not.toHaveBeenCalled()
  expect(second.recipient.transfer).not.toHaveBeenCalled()
  // Prüfen merkt den Entwurf an der Quelle vor („Übergabeentwurf laden“); das ändert weder Verlauf noch Empfänger.
  expect(second.api.native.saveTransfer).toHaveBeenCalledTimes(1)
  expect(rows).toEqual(blocks)
  expect(draft.text).toBe('Entwurf')
  expect(second.draft.text).toBe('Entwurf')
})

it('verlangt nach einer neuen Fassung eines gewählten Blocks eine erneute Prüfung', async () => {
  const { wrapper, recipient, choose, prepare } = await setup()
  await choose(['n-1'])
  await prepare()
  const newer = { ...note, block: { ...note.block, version: 2, text: 'Befund: neu' } } as BlockRow
  await wrapper.setProps({ rows: [newer, row(data.pilot), quiz] })
  expect(wrapper.get('.confirm').attributes('disabled')).toBeDefined()
  expect(wrapper.get('[role=alert]').text()).toContain('Gewählter Umfang geändert')
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(recipient.transfer).not.toHaveBeenCalled()
  await wrapper.findAll('.buttons button')[1]!.trigger('click')
  await prepare()
  expect(wrapper.get('.chosen').text()).toContain('Block n-1 · Fassung 2')
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(recipient.received).toHaveLength(1)
  expect(recipient.received[0]!.text).toContain('Befund: neu')
})

it('sperrt nach einem neuen Stand der Session und prüft nach dem erneuten Öffnen die neue Fassung', async () => {
  const { wrapper, recipient, choose, prepare } = await setup()
  await choose(['n-1'])
  await prepare()
  const newer = { ...note, block: { ...note.block, version: 2, text: 'Befund: neu' } } as BlockRow
  const rows = [newer, row(data.pilot), quiz]
  await wrapper.setProps({ snapshot: { ...snapshot, sequence: 4 }, rows })
  expect(wrapper.get('.confirm').attributes('disabled')).toBeDefined()
  expect(wrapper.get('[role=alert]').text()).toContain('Session geändert')
  await wrapper.findAll('.buttons button')[1]!.trigger('click')
  expect(wrapper.get('.prepare').attributes('disabled')).toBeDefined()
  expect(recipient.transfer).not.toHaveBeenCalled()
  const again = await setup(rows, 4)
  await again.choose(['n-1'])
  await again.prepare()
  expect(again.wrapper.get('.chosen').text()).toContain('Block n-1 · Fassung 2')
  await again.wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(again.recipient.received.map((item) => item.text)).toEqual([expect.stringContaining('Befund: neu')])
})
