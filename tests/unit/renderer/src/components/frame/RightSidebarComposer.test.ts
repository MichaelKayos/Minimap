import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { instanceId } from '@src/shared/sessions/provider-target'
import { conversation } from '@src/shared/contract/native'
import { targets } from '@src/shared/provider-settings'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSidebarChatStore } from '@src/renderer/src/stores/sidebar-chat'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import RightSidebarComposer from '@src/renderer/src/components/frame/RightSidebarComposer.vue'
import RightSidebarEmpty from '@src/renderer/src/components/frame/RightSidebarEmpty.vue'
import { CALL_REFUSALS, type CallRefusal } from '@src/shared/cli-calls/types'
import { messagesFor } from '@src/shared/i18n'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

const id = parse(nativeSessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
const capabilities: NativeCapabilities = {
  version: '2.0',
  models: [{ id: 'sonnet', efforts: [], defaultEffort: null }],
  profiles: ['read-only'],
  features: { stream: 'confirmed', references: 'confirmed', skills: 'confirmed' }
}
const opened = parse(conversation, {
  history: [],
  snapshot: {
    sessionId: id,
    providerId: targets.claudeChat.instanceId,
    accountId: 'test',
    threadId: 'demo',
    phase: 'free',
    sequence: 0,
    lastRun: null
  }
})

const droppedPath = vi.fn<(data: DataTransfer | null) => string | undefined>()

function setup(folders = true, refused?: CallRefusal) {
  const folderList = [{ key: 'root', path: '/repo', busy: false }]
  const open = vi.fn(async () => (refused ? { reason: refused } : { value: opened }))
  const folderFiles = vi.fn(async () => ({ value: [entryPath('README.md')] }))
  const fakes = {
    app: { environment: async () => ({ name: 'repo', path: '/repo' }) },
    native: {
      capabilities: async () => ({ value: capabilities }),
      folders: async () => (folders ? { value: folderList } : { reason: 'unavailable' as const }),
      open,
      folderFiles
    }
  }
  const mounted = mountWithApp(RightSidebarComposer, { props: { droppedPath }, api: fakes })
  return { ...mounted, open, folderFiles, fakes }
}

async function write(wrapper: ReturnType<typeof setup>['wrapper'], text: string) {
  await flushPromises()
  await wrapper.get('textarea').setValue(text)
}

describe('RightSidebarComposer', () => {
  it('öffnet die Session erst beim Senden, übergibt ihr den Entwurf und zeigt sie in der Seitenleiste', async () => {
    const { wrapper, pinia, open } = setup()
    useSessionsStore(pinia).sessions = [session({ id, kind: 'native', status: 'free', location: 'app' })]
    await write(wrapper, 'Erkläre die Architektur')
    expect(open).not.toHaveBeenCalled()
    const before = useSidebarChatStore(pinia).draftId
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(open).toHaveBeenCalledWith({ providerId: targets.claudeChat.instanceId, folder: 'root' })
    const chat = useNativeChatStore(pinia)
    expect(chat.draftFor(id).text).toBe('Erkläre die Architektur')
    // Das Raster nennt die Zahl je Status (agenten-zugriff/05).
    expect(chat.draftFor(id).references).toEqual([
      { kind: 'quote', text: 'Was ich gerade sehe:\nAlle Sessions\n1 frei' }
    ])
    expect(chat.takeSendOnOpen(id)).toBe(true)
    expect(useSidebarChatStore(pinia).draftId).not.toBe(before)
    expect(useRightSidebarStore(pinia).sessionId).toBe(id)
    wrapper.unmount()
  })

  it('öffnet im Standardkonto des Ordners, auch wenn es sich nach dem Zeigen ändert (mehrere-konten/08)', async () => {
    const { wrapper, api, open } = setup()
    await write(wrapper, 'Hallo')
    api.answer(contract.providers.preferences, () => ({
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
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(open).toHaveBeenCalledExactlyOnceWith({ providerId: 'claude:arbeit', folder: 'root' })
    wrapper.unmount()
  })

  it('behält den Entwurf und nennt den Fehler als Wort, wenn kein Ordner da ist', async () => {
    const { wrapper, pinia, open } = setup(false)
    await write(wrapper, 'Hallo')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(open).not.toHaveBeenCalled()
    expect(wrapper.get('[role=status]').text()).toContain('nicht gestartet')
    expect(wrapper.get('textarea').element.value).toBe('Hallo')
    expect(useRightSidebarStore(pinia).sessionId).toBeUndefined()
    const pending = () => useNativeChatStore(pinia).draftFor(useSidebarChatStore(pinia).draftId)
    expect(pending().references).toEqual([{ kind: 'quote', text: 'Was ich gerade sehe:\nAlle Sessions' }])
    await wrapper.get('.page-chip').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(pending().references).toEqual([])
    wrapper.unmount()
  })

  it.each(CALL_REFUSALS)('nennt %s mit seinem Wort, wenn die CLI so nicht startet (cli-aufrufe/53)', async (reason) => {
    const { wrapper } = setup(true, reason)
    await write(wrapper, 'Hallo')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toBe(messagesFor('de').failures.refusals[reason])
    expect(wrapper.get('textarea').element.value).toBe('Hallo')
    wrapper.unmount()
  })

  it('sendet die Seite nicht mit, wenn der Nutzer sie abschaltet, und startet über eine Schnellaktion', async () => {
    const { wrapper, pinia, open } = setup()
    useSessionsStore(pinia).sessions = [session({ id, kind: 'native', status: 'free', location: 'app' })]
    await flushPromises()
    const chip = wrapper.get('.page-chip')
    expect(chip.text()).toContain('Alle Sessions')
    await chip.trigger('click')
    expect(chip.attributes('aria-pressed')).toBe('false')
    await wrapper.get('.quick-action').trigger('click')
    await flushPromises()
    expect(open).toHaveBeenCalledTimes(1)
    const draft = useNativeChatStore(pinia).draftFor(id)
    expect(draft.text).toBe('Welche Sessions brauchen mich gerade, und was ist jeweils zu tun?')
    expect(draft.references).toEqual([])
    wrapper.unmount()
  })

  it('listet Dateien vor dem Start aus dem Ordner der Umgebung', async () => {
    const { wrapper, folderFiles } = setup()
    await write(wrapper, '@')
    await wrapper.get('textarea').trigger('input')
    await flushPromises()
    expect(folderFiles).toHaveBeenCalledWith(targets.claudeChat.instanceId)
    wrapper.unmount()
  })

  it('nimmt eine Datei aus dem Baum über den hereingereichten Leser der Zugdaten an', async () => {
    const { wrapper, pinia } = setup()
    useEnvironmentStore(pinia).environment = { name: 'repo', path: '/repo' }
    await flushPromises()
    droppedPath.mockReturnValueOnce('README.md')
    const dataTransfer = new DataTransfer()
    dataTransfer.setData('application/x-minimap-file', 'marke')
    await wrapper.get('textarea').trigger('drop', { dataTransfer })
    const draft = useNativeChatStore(pinia).draftFor(useSidebarChatStore(pinia).draftId)
    expect(draft.references).toEqual([{ kind: 'file', entry: 'README.md' }])
    wrapper.unmount()
  })

  it('nimmt in der leeren rechten Leiste nur den neuesten Zug aus dem Baum dieses Fensters an', async () => {
    const { wrapper: alone, fakes } = setup()
    alone.unmount()
    const { wrapper, pinia } = mountWithApp(RightSidebarEmpty, { props: { sessions: [] }, api: fakes })
    useEnvironmentStore(pinia).environment = { name: 'repo', path: '/repo' }
    await vi.waitFor(() => expect(wrapper.find('textarea').exists()).toBe(true))
    await flushPromises()
    const drop = (dataTransfer: DataTransfer) => wrapper.get('textarea').trigger('drop', { dataTransfer })
    const references = () => useNativeChatStore(pinia).draftFor(useSidebarChatStore(pinia).draftId).references
    const foreign = new DataTransfer()
    foreign.setData('application/x-minimap-file', 'anderes-fenster')
    await drop(foreign)
    expect(references()).toEqual([])
    const own = new DataTransfer()
    useDragStore(pinia).marks.startFileDrag(own, '@README.md', 'README.md')
    await drop(own)
    expect(references()).toEqual([{ kind: 'file', entry: 'README.md' }])
    wrapper.unmount()
  })
})
