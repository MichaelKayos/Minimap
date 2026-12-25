import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { destination, handoffDraft } from '@src/shared/sessions/native-handoff'
import { targets } from '@src/shared/provider-settings'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import NativeHandoff from '@src/renderer/src/components/sessions/NativeHandoff.vue'
import NativeTerminalLink from '@src/renderer/src/components/sessions/NativeTerminalLink.vue'
import { tid } from '@tests/fakes/terminal-id'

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
const session = {
  id: link.sessionId,
  title: link.name,
  kind: 'native' as const,
  providerId: 'claude',
  cwd: link.cwd,
  archived: false,
  lastActivity: 1,
  location: 'nowhere' as const
}
const stored = parse(handoffDraft, {
  id: crypto.randomUUID(),
  sessionId: snapshot.sessionId,
  sequence: 3,
  kind: 'terminal',
  providerId: 'codex',
  files: ['README.md'],
  folder,
  name: 'Weiter',
  text: 'Noch offen'
})
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
  vi.restoreAllMocks()
})
async function setup(pending?: boolean, offline = false) {
  const draft = newDraft()
  draft.text = 'Quelle'
  draft.options = { model: 'demo', profile: 'approval', shell: true, effort: null }
  const { wrapper, api } = mountWithApp(NativeHandoff, {
    attach: true,
    language: 'en',
    props: {
      snapshot,
      draft,
      title: 'Test',
      cwd: '/repo',
      disabled: false,
      rows: [
        { kind: 'user', id: 'u1', text: 'Frage' },
        { kind: 'assistant', id: 'a2', text: 'Antwort', state: 'done' }
      ]
    },
    api: {
      providers: {
        targets: offline
          ? vi.fn().mockRejectedValue(Error('Verbindung'))
          : vi.fn().mockResolvedValue(Object.values(targets))
      },
      native: {
        transferInfo: vi.fn().mockResolvedValue({
          value: { links: [], ...(pending === undefined ? {} : { pending: { request: stored, unclear: pending } }) }
        }),
        folders: vi.fn().mockResolvedValue({
          value: [
            { ...folder, busy: false },
            { key: 'root', path: '/repo', busy: false }
          ]
        }),
        files: vi.fn().mockResolvedValue({ value: ['file.ts', 'README.md'] }),
        overview: vi.fn().mockResolvedValue({ revision: 1, sessions: [session] }),
        saveTransfer: vi.fn().mockResolvedValue({ value: true }),
        transfer: vi.fn().mockResolvedValue({ value: link }),
        connection: vi.fn().mockResolvedValue({ state: 'ready', subscription: true, accountId: 'target' }),
        resume: vi.fn().mockResolvedValue({ reason: 'busy' })
      }
    }
  })
  mounted.push(wrapper)
  const open = vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue(undefined)
  await flushPromises()
  async function prepare(choice = 'native:claude', text = 'Weiter') {
    await wrapper.get('.destination').setValue(choice)
    await wrapper.get('.folder').setValue('linked')
    await wrapper.get('textarea').setValue(text)
    await wrapper.get('.prepare').trigger('click')
    await flushPromises()
  }
  async function confirm() {
    await wrapper.get('.confirm').trigger('click')
    await flushPromises()
  }
  return { wrapper, api, open, prepare, confirm, draft }
}
it('bindet nur ausdrücklich gewählte Texte und Dateien an den neuen Chat und das geprüfte Konto', async () => {
  const { wrapper, api, open, draft, confirm } = await setup()
  expect(wrapper.get('.prepare').attributes('disabled')).toBeDefined()
  await wrapper.get('.destination').setValue('native:claude')
  await wrapper.get('.folder').setValue('linked')
  await wrapper.findAll('.snippets button').at(-1)!.trigger('click')
  await wrapper.get('.list input').setValue(true)
  await wrapper.get('.prepare').trigger('click')
  await flushPromises()
  expect(wrapper.get('pre').text()).toBe('Antwort')
  expect(wrapper.text()).toContain('file.ts')
  expect(api.native.saveTransfer).toHaveBeenCalledWith(
    expect.objectContaining({ folder, files: ['file.ts'], text: 'Antwort' })
  )
  expect(api.native.transfer).not.toHaveBeenCalled()
  await confirm()
  expect(api.native.transfer).toHaveBeenCalledWith(
    expect.objectContaining({
      confirmed: true,
      providerId: 'claude',
      accountId: 'target',
      folder,
      sequence: 3,
      kind: 'native',
      files: ['file.ts']
    })
  )
  expect(api.native.transfer.mock.calls[0]?.[0]).not.toHaveProperty('options')
  expect(api.native.start).not.toHaveBeenCalled()
  expect(open).toHaveBeenCalledWith(session)
  expect(wrapper.emitted('close')).toHaveLength(1)
  expect(draft.text).toBe('Quelle')
})
it.each([true, false])('stellt eine Übergabe wieder her und sendet nichts vor Bestätigung (%s)', async (unclear) => {
  const { wrapper, api } = await setup(unclear)
  expect(wrapper.find('[role=alert]').exists()).toBe(unclear)
  await wrapper.get('fieldset > button').trigger('click')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Noch offen')
  expect(wrapper.get<HTMLSelectElement>('.folder').element.value).toBe('linked')
  expect(wrapper.get<HTMLSelectElement>('.destination').element.value).toBe('terminal:codex')
  expect(wrapper.find('[role=alert]').exists()).toBe(unclear)
  await wrapper.get('.prepare').trigger('click')
  await flushPromises()
  expect(wrapper.get('pre').text()).toBe('Noch offen\n@README.md')
  expect(api.native.transfer).not.toHaveBeenCalled()
  expect(api.native.connection).not.toHaveBeenCalled()
})
it('verweigert eine veraltete Bestätigung nach einer neuen Nachricht', async () => {
  const { wrapper, prepare, api } = await setup()
  await prepare()
  await wrapper.setProps({ snapshot: { ...snapshot, sequence: 4 } })
  expect(wrapper.get('.confirm').attributes('disabled')).toBeDefined()
  expect(wrapper.get('[role=alert]').text()).toContain('Session changed')
  expect(api.native.transfer).not.toHaveBeenCalled()
})
it('behält bei Speicherfehler, abgelaufener Anmeldung und Verbindungsfehler den Entwurf', async () => {
  const { wrapper, prepare, api } = await setup()
  api.native.saveTransfer.mockResolvedValueOnce({ reason: 'storage' })
  await prepare()
  expect(wrapper.text()).toContain('Handoff not completed')
  api.native.connection.mockResolvedValueOnce({ state: 'sign-in-required', reason: 'signed-out', subscription: false })
  await prepare()
  expect(wrapper.text()).toContain('selected destination is unavailable')
  api.native.connection.mockRejectedValueOnce(Error('Verbindung'))
  await prepare()
  expect(wrapper.text()).toContain('Could not open')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Weiter')
  expect(api.native.transfer).not.toHaveBeenCalled()
})
it('zeigt den Ausfall der Zielliste und lässt keinen Start zu', async () => {
  const { wrapper } = await setup(undefined, true)
  expect(wrapper.get('[role=alert]').text()).toContain('Could not open')
  expect(wrapper.get('.prepare').attributes('disabled')).toBeDefined()
})
it('verhindert zu lange Terminaltexte und automatische Wiederholung bei unklarer Rückmeldung', async () => {
  const { api, prepare, confirm, wrapper } = await setup()
  await wrapper.get('.destination').setValue('terminal:codex')
  await wrapper.get('textarea').setValue('x'.repeat(30001))
  expect(wrapper.get('.prepare').attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('Shorten')
  await prepare('terminal:codex')
  api.native.transfer.mockResolvedValueOnce({ reason: 'unclear' })
  await confirm()
  expect(wrapper.get('[role=alert]').text()).toContain('could not be confirmed')
  await prepare()
  api.native.transfer.mockResolvedValueOnce({ reason: 'wrong-account' })
  await confirm()
  expect(wrapper.text()).toContain('Handoff not completed')
  await prepare('terminal:claude')
  api.native.transfer.mockRejectedValueOnce(Error('Verbindung'))
  await confirm()
  expect(api.native.transfer).toHaveBeenCalledTimes(3)
  expect(wrapper.find('.confirm').exists()).toBe(false)
  expect(wrapper.get('[role=alert]').text()).toContain('could not be confirmed')
  expect(wrapper.emitted('close')).toBeUndefined()
})
it('übernimmt die PTY nur bei passendem Anbieter und Ort und öffnet sie beim nächsten Mal direkt', async () => {
  const { api, wrapper, prepare, confirm } = await setup()
  const shells = useShellsStore()
  const attach = vi.spyOn(shells, 'attachAgent').mockResolvedValue(true)
  const show = vi.spyOn(shells, 'show').mockResolvedValue(true)
  const shellId = 'agent-a'
  const target = parse(destination, { ...link, sessionId: shellId, kind: 'terminal', providerId: 'codex' })
  api.native.transfer.mockResolvedValueOnce({ value: target })
  const shell = { shellId, terminalId: tid(1), shell: 'codex', agent: 'codex', folder: link.cwd, ended: false }
  api.shell.kept.mockResolvedValueOnce([{ ...shell, folder: '/other' }]).mockResolvedValueOnce([shell])
  await prepare('terminal:codex')
  await confirm()
  expect(attach).not.toHaveBeenCalled()
  expect(wrapper.get('[role=status]').text()).toContain('Created')
  await wrapper.get('details .row button').trigger('click')
  await flushPromises()
  expect(attach).toHaveBeenCalledWith({ shellId, agent: 'codex', folder: link.cwd }, link.name)
  vi.spyOn(shells, 'byId').mockReturnValue({
    id: shellId,
    state: 'open',
    connected: true,
    agent: 'codex',
    folder: link.cwd
  })
  await wrapper.get('details .row button').trigger('click')
  await flushPromises()
  expect(show).toHaveBeenCalledWith(shellId)
  vi.mocked(shells.byId).mockReturnValue({
    id: shellId,
    state: 'open',
    connected: true,
    agent: 'codex',
    folder: '/other'
  })
  await wrapper.get('details .row button').trigger('click')
  await flushPromises()
  expect(show).toHaveBeenCalledTimes(1)
})
it('sucht die neue Claude-CLI in der Terminalübersicht und startet sie nicht doppelt', async () => {
  const { api, wrapper, prepare, confirm, open } = await setup()
  const target = parse(destination, { ...link, kind: 'terminal' })
  api.native.transfer.mockResolvedValueOnce({ value: target })
  const row = { ...session, kind: 'terminal' as const }
  api.sessions.list
    .mockResolvedValueOnce({ revision: 1, sessions: [] })
    .mockResolvedValueOnce({ revision: 2, sessions: [row] })
  await prepare('terminal:claude')
  await confirm()
  expect(open).not.toHaveBeenCalled()
  await wrapper.get('details .row button').trigger('click')
  await flushPromises()
  expect(open).toHaveBeenCalledWith(row)
  expect(api.native.transfer).toHaveBeenCalledOnce()
})
it('sucht einen lokalen Verlauf und prüft beim Fortsetzen die ursprüngliche Bindung', async () => {
  const { wrapper, api, open } = await setup()
  await wrapper.get('details input[type=search]').setValue('none')
  const history = wrapper.findAll('details').at(-1)!
  await history.get('input').setValue('nicht vorhanden')
  expect(history.find('.row').exists()).toBe(false)
  await history.get('input').setValue('Ziel')
  await history.findAll('button').at(-1)!.trigger('click')
  await flushPromises()
  expect(api.native.resume).toHaveBeenCalledWith(session.id)
  expect(open).not.toHaveBeenCalled()
  await history.get('button').trigger('click')
  await flushPromises()
  expect(open).toHaveBeenCalledWith(session)
})
async function terminal() {
  const { wrapper, api } = mountWithApp(NativeTerminalLink, {
    language: 'en',
    attach: true,
    props: { id: 'agent-a' },
    api: {
      native: {
        terminalSource: vi.fn().mockResolvedValue({ value: link }),
        overview: vi.fn().mockResolvedValue({ revision: 1, sessions: [session] })
      }
    }
  })
  mounted.push(wrapper)
  await flushPromises()
  const open = vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue(undefined)
  const draft = useNativeChatStore().draftFor(link.sessionId)
  return { wrapper, api, open, draft }
}
it('übergibt eine Notiz als ungesendeten Entwurf an den Quellchat', async () => {
  const { wrapper, api, open, draft } = await terminal()
  draft.text = 'Erhalten'
  await wrapper.get('.return-chat').trigger('click')
  await wrapper.get('textarea').setValue('Ergebnis')
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(open).toHaveBeenCalledWith(session)
  expect(draft.text).toBe('Erhalten\n\nErgebnis')
  expect(wrapper.find('textarea').exists()).toBe(false)
  expect(api.native.start).not.toHaveBeenCalled()
})
it('behält die Notiz bei fehlender Quelle, Überlänge oder Verbindungsabbruch und verwirft veraltete Links', async () => {
  const { wrapper, api, open, draft } = await terminal()
  await wrapper.get('.return-chat').trigger('click')
  api.native.overview.mockResolvedValueOnce({ revision: 1, sessions: [] })
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  await wrapper.get('textarea').setValue('Ergebnis')
  draft.text = 'a'.repeat(100000)
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(open).not.toHaveBeenCalled()
  draft.text = 'Alt'
  api.native.overview.mockRejectedValueOnce(Error('Verbindung'))
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(draft.text).toBe('Alt')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Ergebnis')
  api.native.terminalSource.mockResolvedValueOnce({ reason: 'missing' })
  await wrapper.setProps({ id: 'agent-b' })
  await flushPromises()
  expect(wrapper.find('.return-chat').exists()).toBe(false)
  await wrapper.setProps({ id: undefined })
  expect(api.native.terminalSource).toHaveBeenCalledTimes(2)
})
