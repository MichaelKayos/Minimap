import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { native } from '@src/shared/contract/native'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import type { SessionStatus } from '@src/shared/session'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useViewStore } from '@src/renderer/src/stores/view'
import { single } from '@src/renderer/src/frame/layout'
import type { PaneId } from '@src/shared/pane'
import NativeChatHeader from '@src/renderer/src/components/sessions/NativeChatHeader.vue'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'

const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'claude',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const sessionId = snapshot.sessionId
const agent = session({ id: sessionId, kind: 'native', status: 'free', location: 'app', title: 'Chat' })
const mounted: { unmount(): void }[] = []
afterEach(async () => {
  await vi.dynamicImportSettled()
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

function header(status: SessionStatus = 'free', pane?: PaneId, archived = false) {
  const mountedHeader = mountWithApp(NativeChatHeader, {
    props: {
      pane,
      sessionId,
      title: 'Chat',
      status,
      snapshot,
      draft: newDraft(),
      rows: [],
      viewOnly: false
    },
    stubs: { NativeContext: true, NativeChatIdentity: true, NativeTeam: true, NativeHandoff: true },
    attach: true
  })
  mounted.push(mountedHeader.wrapper)
  useSessionsStore(mountedHeader.pinia).sessions = [{ ...agent, status, archived }]
  return mountedHeader
}
const entries = (wrapper: ReturnType<typeof header>['wrapper']) =>
  wrapper.findAll('[role=menuitem]').map((item) => item.attributes('data-command'))

describe('Gesprächsbaum (remote-control/72)', () => {
  const other = (id: string, title: string, part: object = {}) => ({ ...agent, id, title, ...part }) as typeof agent
  it('zählt, was aus dem Chat abzweigte, ohne Archiviertes, und öffnet es', async () => {
    const { wrapper, pinia } = header()
    const origins = [agent.id]
    useSessionsStore(pinia).sessions = [
      agent,
      other('b', 'Export bauen', { status: 'needs-you', origins }),
      other('c', 'Alt', { archived: true, origins })
    ]
    const shown = vi.spyOn(useViewOpenStore(pinia), 'showAlone').mockResolvedValue(true)
    await flushPromises()
    await wrapper.get('button[aria-label="1 Zweig"]').trigger('click')
    await flushPromises()
    const item = document.querySelector<HTMLElement>('[data-command="branch-b"]')!
    expect(item.textContent).toMatch(/Export bauen · braucht dich/i)
    item.click()
    await flushPromises()
    expect(shown.mock.calls[0]![0]).toMatchObject({ id: 'b' })
  })

  it('führt aus einem Zweig zum Ursprung und nennt bei Zusammengeführtem alle; sonst steht nichts da', async () => {
    const { wrapper, pinia } = header()
    expect(wrapper.find('.origin').exists()).toBe(false)
    const [one, two] = [other('b', 'Export'), other('c', 'Format')]
    useSessionsStore(pinia).sessions = [{ ...agent, origins: [one.id] }, one, two]
    await flushPromises()
    expect(wrapper.get('.origin').text()).toBe('aus „Export“')
    useSessionsStore(pinia).sessions = [{ ...agent, origins: [one.id, two.id] }, one, two]
    await flushPromises()
    expect(wrapper.find('button[aria-label="Aus 2 Zweigen"]').exists()).toBe(true)
  })
})

describe('Kopfzeile einer Agenten-Session (native-agent-sessions/80)', () => {
  it('hat genau ein ⋯: das Menü des Feldes mit Umbenennen, Aktionen und Beenden', async () => {
    const { wrapper } = header()
    expect(wrapper.findAll('button.pane-more')).toHaveLength(1)
    expect(wrapper.find('.session-actions').exists()).toBe(false)
    await wrapper.get('button.pane-more').trigger('click')
    expect(entries(wrapper)).toEqual([
      'pane-rename',
      'pane-native-preview',
      'pane-native-handoff',
      'pane-native-excerpts',
      'pane-native-team',
      'pane-native-automation',
      'pane-native-close'
    ])
  })

  it('im Feld: dazu die Einträge des Feldes, Beenden bleibt am Ende', async () => {
    const { wrapper, pinia } = header('free', 'p1' as PaneId)
    const view = useViewStore(pinia)
    await view.switchWorkspace(single('a' as PaneId, { kind: 'session', id: sessionId, reading: false }))
    await wrapper.setProps({ pane: view.panes[0]!.id })
    await wrapper.get('button.pane-more').trigger('click')
    // Wie bei einer Terminal-Session auch „In die rechte Seitenleiste“.
    expect(entries(wrapper)).toEqual([
      'pane-rename',
      'pane-native-preview',
      'pane-native-handoff',
      'pane-native-excerpts',
      'pane-native-team',
      'pane-native-automation',
      'pane-beside',
      'pane-right-sidebar',
      'pane-split-right',
      'pane-split-down',
      'pane-maximize',
      'pane-move',
      'pane-move-tab',
      'pane-balance',
      'pane-close',
      'pane-lock',
      'pane-native-close'
    ])
  })

  it('öffnet dasselbe Menü mit Rechtsklick, geht mit Pfeiltasten und gibt den Fokus mit Escape zurück', async () => {
    const { wrapper } = header()
    await wrapper.get('header').trigger('contextmenu', { clientX: 10, clientY: 10 })
    const menu = wrapper.get('[role=menu]')
    expect(document.activeElement?.getAttribute('data-command')).toBe('pane-rename')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement?.getAttribute('data-command')).toBe('pane-native-preview')
    await menu.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role=menu]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('button.pane-more').element)
  })

  it('öffnet eine Aktion als Dialog wie früher das eigene ⋯', async () => {
    const { wrapper } = header()
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command=pane-native-team]').trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'NativeTeam' }).exists()).toBe(true)
  })

  it('beendet nach Rückfrage über ⋯ und über ■; ein Abbruch ändert nichts', async () => {
    const { wrapper, api, pinia } = header()
    const dialogs = useDialogsStore(pinia)
    api.answer(native.close, () => ({ value: true }))
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command=pane-native-close]').trigger('click')
    expect(dialogs.question?.title).toBe('Agenten-Session beenden')
    expect(dialogs.question?.body).toContain('Chat')
    dialogs.answer(false)
    await flushPromises()
    expect(api.native.close).not.toHaveBeenCalled()
    await wrapper.get('button.native-end').trigger('click')
    dialogs.answer(true)
    await flushPromises()
    expect(api.native.close).toHaveBeenCalledWith(sessionId)
  })

  it('sperrt Beenden, solange ein Auftrag läuft, und nennt den Grund', async () => {
    const { wrapper, api } = header('running')
    const stop = wrapper.get('button.native-end')
    expect(stop.attributes('aria-disabled')).toBe('true')
    expect(stop.attributes('title')).toBe('Unterbrich zuerst den laufenden Auftrag.')
    await wrapper.get('button.pane-more').trigger('click')
    const close = wrapper.get('[data-command=pane-native-close]')
    expect(close.attributes('aria-disabled')).toBe('true')
    expect(close.attributes('title')).toBe('Unterbrich zuerst den laufenden Auftrag.')
    await close.trigger('click')
    await stop.trigger('click')
    expect(api.native.close).not.toHaveBeenCalled()
  })

  it('bietet bei einer beendeten Session „Verlauf lokal löschen“ im ⋯, ohne ■', async () => {
    const { wrapper, api, pinia } = header('ended')
    const dialogs = useDialogsStore(pinia)
    api.answer(native.deleteHistory, () => ({ value: true }))
    expect(wrapper.find('button.native-end').exists()).toBe(false)
    await wrapper.get('button.pane-more').trigger('click')
    expect(entries(wrapper)).not.toContain('pane-native-close')
    await wrapper.get('[data-command=pane-native-delete-history]').trigger('click')
    expect(dialogs.question?.title).toBe('Verlauf lokal löschen')
    dialogs.answer(true)
    await flushPromises()
    expect(api.native.deleteHistory).toHaveBeenCalledWith(sessionId)
  })

  it('archiviert eine beendete Session über ⋯ und stellt eine archivierte wieder her (native-agent-sessions/81)', async () => {
    const { wrapper, api } = header('ended')
    api.answer(native.archive, () => ({ value: true }))
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command=pane-native-archive]').trigger('click')
    await flushPromises()
    expect(api.native.archive).toHaveBeenCalledWith(sessionId)

    const restored = header('ended', undefined, true)
    restored.api.answer(native.unarchive, () => ({ value: true }))
    await restored.wrapper.get('button.pane-more').trigger('click')
    expect(entries(restored.wrapper)).not.toContain('pane-native-archive')
    await restored.wrapper.get('[data-command=pane-native-unarchive]').trigger('click')
    await flushPromises()
    expect(restored.api.native.unarchive).toHaveBeenCalledWith(sessionId)
  })
})
