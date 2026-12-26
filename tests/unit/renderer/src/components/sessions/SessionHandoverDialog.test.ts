/**
 * „In neuem Chat fortsetzen“ in der Leseansicht (remote-control/07): vom Knopf im Streifen bis zum gestarteten Chat.
 * An die Vorlage geht dabei nichts, und ein gescheiterter Start lässt den Entwurf stehen.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { native } from '@src/shared/contract/native'
import type { HistoryEntry, Session } from '@src/shared/session'
import { accountId, nativeSessionId } from '@src/shared/sessions/native-values'
import { targets } from '@src/shared/provider-settings'
import ReadingDock from '@src/renderer/src/components/sessions/ReadingDock.vue'
import SessionHandoverDialog from '@src/renderer/src/components/sessions/SessionHandoverDialog.vue'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

const chatId = parse(nativeSessionId, '8205d849-41ed-46ae-b51c-d64d21359215')
const account = parse(accountId, 'local')
const names = { path: '/repo.worktrees/x', name: 'x', branch: 'minimap/session-7f3a' }
const form = { base: 'main', bases: ['main'], dirty: false, short: '7f3a', names }
const history: HistoryEntry[] = [
  { kind: 'message', role: 'user', text: 'Bau es' },
  { kind: 'message', role: 'assistant', text: 'Gebaut' }
]
const running = { location: 'terminal', status: 'running' } as const
const ended = { location: 'nowhere', status: 'ended' } as const
const preferences = {
  primary: targets.chat,
  folder: null,
  last: null,
  remember: false,
  disabled: [],
  file: null,
  policy: null
}

interface World {
  read?: () => Promise<HistoryEntry[]>
  profiles?: ('read-only' | 'approval' | 'workspace' | 'full')[]
  signedOut?: boolean
}

async function open(fields: Partial<Session>, { read, profiles, signedOut }: World = {}) {
  const template = session({ id: 'vorlage', title: 'Suchindex', ...fields })
  const { wrapper, api, pinia } = mountWithApp(ReadingDock, {
    attach: true,
    props: { session: template },
    api: {
      host: { id: 'linux' },
      providers: { preferences: async () => ({ value: preferences }), targets: async () => Object.values(targets) },
      sessions: {
        history: vi.fn(read ?? (async () => history)),
        handover: vi.fn(async () => ({ value: 'Weiter\n\n> Bau es' })),
        resume: vi.fn(),
        stop: vi.fn()
      },
      newSession: { worktreeForm: async () => form }
    }
  })
  const created = session({ id: chatId, kind: 'native', title: 'Weiter' })
  api.answer(native.connection, () =>
    signedOut
      ? { state: 'sign-in-required', subscription: false, reason: 'signed-out' }
      : { state: 'ready', subscription: true, accountId: account }
  )
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: {
        stream: 'confirmed',
        sandbox: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'confirmed',
        'workspace-write': 'confirmed',
        bypass: 'confirmed'
      },
      profiles: profiles ?? ['read-only', 'approval'],
      models: [
        { id: 'opus', efforts: [], defaultEffort: null },
        { id: 'haiku', efforts: [], defaultEffort: null }
      ]
    }
  }))
  api.answer(native.folders, () => ({
    value: [
      { key: 'root', path: '/repo', busy: fields.status !== 'ended' },
      { key: 'neu', path: names.path, busy: false }
    ]
  }))
  api.answer(native.overview, () => ({ revision: 1, sessions: [created] }))
  api.native.open.mockResolvedValue({ value: { snapshot: { sessionId: chatId } } } as never)
  api.native.start.mockResolvedValue({ value: {} } as never)
  api.newSession.provision.mockResolvedValue({ ok: true, path: names.path })
  const show = vi.spyOn(useRightSidebarStore(pinia), 'showSession').mockResolvedValue()
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'In neuem Chat fortsetzen')!
    .trigger('click')
  await vi.waitFor(() => expect(wrapper.findComponent(SessionHandoverDialog).exists()).toBe(true))
  await flushPromises()
  const dialog = wrapper.getComponent(SessionHandoverDialog)
  const [folder, model, access] = dialog.findAll<HTMLSelectElement>('.row select')
  const submit = async () => {
    await dialog.get('form').trigger('submit')
    await flushPromises()
  }
  return { wrapper, api, show, created, dialog, folder: folder!, model: model!, access: access!, submit }
}
type Opened = Awaited<ReturnType<typeof open>>
const boxes = (dialog: Opened['dialog']) => dialog.findAll<HTMLInputElement>('input[type=checkbox]')
const isOpen = (wrapper: Opened['wrapper']) => wrapper.findComponent(SessionHandoverDialog).exists()

describe('In neuem Chat fortsetzen', () => {
  it('bietet Teile, Auftrag, Ordner, Modell und Berechtigungen und startet den Chat neben der Leseansicht', async () => {
    const { wrapper, api, show, created, dialog, folder, model, access, submit } = await open(ended)
    expect(dialog.get('legend').text()).toBe('Aus dem Verlauf mitgeben')
    expect(boxes(dialog).map(({ element }) => [element.checked, element.disabled])).toEqual([
      [true, false],
      [true, false],
      [false, true]
    ])
    expect(folder.element.value).toBe('none')
    expect(access.element.selectedOptions[0]!.text).toBe('Erst fragen')
    expect(dialog.get('.button.primary').attributes('disabled')).toBeDefined()
    await boxes(dialog)[1]!.setValue(false)
    await dialog.get('textarea').setValue('Weiter')
    await model.setValue('haiku')
    await submit()
    expect(api.sessions.handover).toHaveBeenCalledWith({
      sessionId: 'vorlage',
      prompt: 'Weiter',
      parts: { ask: true, latest: false, files: false }
    })
    expect(api.native.open).toHaveBeenCalledExactlyOnceWith({ providerId: 'claude', folder: 'root' })
    expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        sessionId: chatId,
        prompt: 'Weiter\n\n> Bau es',
        options: { model: 'haiku', effort: null, profile: 'approval', shell: true }
      })
    )
    expect(api.newSession.provision).not.toHaveBeenCalled()
    expect(show).toHaveBeenCalledExactlyOnceWith(created)
    expect(isOpen(wrapper)).toBe(false)
  })

  it.each([
    ['laufend', running],
    ['wartend', { location: 'terminal', status: 'needs-you' }],
    ['frei in VS Code', { location: 'terminal', status: 'free', hostApp: 'vscode' }],
    ['im Hintergrund', { location: 'background', status: 'running' }]
  ] as const)('legt für eine Vorlage (%s) einen neuen Worktree an und startet dort', async (_name, fields) => {
    const { api, dialog, folder, submit } = await open(fields)
    expect(folder.element.value).toBe('new')
    expect(folder.element.options[0]!.text).toBe('Hauptordner · Belegt')
    await dialog.get('textarea').setValue('Weiter')
    await submit()
    expect(api.newSession.provision).toHaveBeenCalledOnce()
    expect(api.native.open).toHaveBeenCalledExactlyOnceWith({ providerId: 'claude', folder: 'neu' })
  })

  it('schickt nichts an die Vorlage: kein Fortsetzen, kein Beenden, kein Auftrag an ihre ID', async () => {
    const { api, dialog, submit } = await open(running)
    await dialog.get('textarea').setValue('Weiter')
    await submit()
    expect(api.sessions.resume).not.toHaveBeenCalled()
    expect(api.sessions.stop).not.toHaveBeenCalled()
    expect(api.newSession.start).not.toHaveBeenCalled()
    for (const call of [...api.native.open.mock.calls, ...api.native.start.mock.calls])
      expect(JSON.stringify(call)).not.toContain('vorlage')
  })

  it('startet bei einem zweiten Klick während des Starts nichts doppelt', async () => {
    const { api, dialog } = await open(ended)
    await dialog.get('textarea').setValue('Weiter')
    void dialog.get('form').trigger('submit')
    void dialog.get('form').trigger('submit')
    await flushPromises()
    expect(api.native.open).toHaveBeenCalledOnce()
    expect(api.native.start).toHaveBeenCalledOnce()
  })

  it('geht ohne Verlauf nur mit eigenem Auftrag', async () => {
    const { api, dialog, submit } = await open(ended, { read: () => Promise.reject(new Error('weg')) })
    expect(boxes(dialog).every(({ element }) => element.disabled && !element.checked)).toBe(true)
    await dialog.get('textarea').setValue('Weiter')
    await submit()
    const none = { ask: false, latest: false, files: false }
    expect(api.sessions.handover).toHaveBeenCalledWith(expect.objectContaining({ parts: none }))
    expect(api.native.start).toHaveBeenCalledOnce()
  })
})

describe('Scheitert der Start, bleiben Auftrag und Auswahl stehen', () => {
  async function expectKept({ wrapper, dialog, model }: Opened, reason: string) {
    expect(isOpen(wrapper)).toBe(true)
    expect(dialog.text()).toContain(reason)
    expect(dialog.get('textarea').element.value).toBe('Weiter')
    expect(model.element.value).toBe('haiku')
    expect(boxes(dialog)[0]!.element.checked).toBe(false)
  }
  async function filled(fields: Partial<Session>) {
    const view = await open(fields)
    await view.dialog.get('textarea').setValue('Weiter')
    await view.model.setValue('haiku')
    await boxes(view.dialog)[0]!.setValue(false)
    return view
  }

  it('bei belegtem Ordner', async () => {
    const view = await filled(ended)
    view.api.native.start.mockResolvedValue({ reason: 'busy' })
    await view.submit()
    await expectKept(view, 'Arbeitsordner belegt')
    expect(view.show).not.toHaveBeenCalled()
  })

  it('bei fehlender Anmeldung', async () => {
    const view = await filled(ended)
    view.api.native.open.mockResolvedValue({ reason: 'signed-out' })
    await view.submit()
    await expectKept(view, 'Melde das Konto an und prüfe erneut.')
    expect(view.dialog.get('.button.primary').attributes('disabled')).toBeDefined()
  })

  it('bei nicht lesbarem Verlauf, ohne einen Worktree anzulegen', async () => {
    const view = await filled(running)
    view.api.sessions.handover.mockResolvedValue({ reason: 'no-history' })
    await view.submit()
    await expectKept(view, 'Verlauf nicht lesbar')
    expect(view.api.newSession.provision).not.toHaveBeenCalled()
  })

  it('fragt vor den Befehlen des Worktrees und startet erst nach der Zustimmung, im selben Worktree', async () => {
    const view = await filled(running)
    const { api, dialog, submit } = view
    api.newSession.provision.mockResolvedValue({
      ok: false,
      worktree: names.path,
      setup: ['npm ci'],
      failure: { kind: 'setup-approval', message: 'npm ci' }
    })
    await submit()
    await expectKept(view, 'npm ci')
    expect(dialog.get('.button.primary').text()).toBe('Vorbereitung zulassen und ausführen')
    expect(api.native.open).not.toHaveBeenCalled()

    api.git.prepareWorktree.mockResolvedValue({ ok: true })
    await submit()
    expect(api.git.prepareWorktree).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: names.path, approved: ['npm ci'] })
    )
    expect(api.newSession.provision).toHaveBeenCalledOnce()
    expect(api.native.start).toHaveBeenCalledOnce()
  })

  it('legt nach einem belegten Start keinen zweiten Worktree an', async () => {
    const { api, submit } = await filled(running)
    api.native.start.mockResolvedValueOnce({ reason: 'busy' })
    await submit()
    await submit()
    expect(api.newSession.provision).toHaveBeenCalledOnce()
    expect(api.native.start).toHaveBeenCalledTimes(2)
  })
})

describe('Berechtigungen', () => {
  it('zeigt nur, was der Anbieter zulässt', async () => {
    const { access } = await open(ended, { profiles: ['read-only'] })
    expect([...access.element.options].map(({ text }) => text)).toEqual(['Nur lesen'])
  })

  it('startet „Ohne Rückfragen“ erst nach der Bestätigung', async () => {
    const { api, dialog, access, submit } = await open(ended, { profiles: ['read-only', 'approval', 'full'] })
    await dialog.get('textarea').setValue('Weiter')
    await access.setValue('full')
    await submit()
    expect(api.native.open).not.toHaveBeenCalled()
    await dialog.get('.full-confirmation .confirm').trigger('click')
    await flushPromises()
    expect(api.native.start).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ options: { model: 'opus', effort: null, profile: 'full' } })
    )
  })

  it('nennt eine fehlende Anmeldung schon beim Öffnen', async () => {
    const { dialog } = await open(ended, { signedOut: true })
    expect(dialog.get('.access [role=status]').text()).toBe('Melde das Konto an und prüfe erneut.')
  })
})
