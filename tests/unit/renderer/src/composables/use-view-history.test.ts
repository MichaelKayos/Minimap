import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import { useReadingPositionsStore } from '@src/renderer/src/stores/reading-positions'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useOpenFile } from '@src/renderer/src/composables/use-open-file'
import { useViewHistory } from '@src/renderer/src/composables/use-view-history'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import TitleBar from '@src/renderer/src/components/frame/TitleBar.vue'
import { sid } from '@tests/fakes/session-id'

const Host = defineComponent({
  props: { withTitleBar: Boolean },
  setup(props) {
    useViewHistory()
    return () => (props.withTitleBar ? h(TitleBar, { environment: { name: 'Nordlicht', path: '/projekt' } }) : h('div'))
  }
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function start(api: FakeApiOverrides = {}, withTitleBar = false) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mount = mountWithApp(Host, {
    api,
    pinia,
    attach: true,
    props: { withTitleBar },
    stubs: { ProjectSetup: true, FolderSwitcher: true }
  })
  mounted = mount.wrapper
  await flushPromises()
  return { api: mount.api, wrapper: mount.wrapper, shown: useViewStore(), history: useViewHistoryStore() }
}

describe('useViewHistory (app-rahmen/30)', () => {
  it('behält beim Wechsel zwischen Workflows und Inbox die Auswahl im Verlauf', async () => {
    const { shown, history } = await start()
    await shown.navigate({ type: 'workflows', definition: 'freigabe' })
    await shown.navigate({ type: 'page', kind: 'inbox' })
    await history.back()
    expect(shown.view).toEqual({ kind: 'workflows', definition: 'freigabe' })
    await history.forward()
    expect(shown.page).toBe('inbox')
  })

  it('hält die Ansicht beim Einhängen fest und jeden Wechsel danach', async () => {
    const { history } = await start()
    expect(history.hasBack).toBe(false)
    await useViewOpenStore().showFile('a.md')
    await flushPromises()
    expect(history.hasBack).toBe(true)
  })

  it('kehrt von B über dessen Abschnitt zur Lesestelle in A zurück und wieder vor', async () => {
    const { shown, history } = await start({ app: { missingFiles: async () => [] } })
    const positions = useReadingPositionsStore()
    const open = useOpenFile()
    await useViewOpenStore().showFile('A.md')
    const a = document.createElement('div')
    const b = document.createElement('div')
    positions.attach('A.md', a)
    a.scrollTop = 130
    await open('B.md', undefined, shown.activePane, 'here')
    positions.attach('B.md', b)
    b.scrollTop = 42
    history.jump()
    b.scrollTop = 330
    b.dispatchEvent(new Event('scroll'))
    b.scrollTop = 380
    b.dispatchEvent(new Event('scroll'))
    const layout = shown.arrangement
    await history.back()
    expect(shown.activeFile).toBe('B.md')
    expect(shown.arrangement).toBe(layout)
    expect(b.scrollTop).toBe(42)
    a.scrollTop = 0
    await history.back()
    expect(shown.activeFile).toBe('A.md')
    expect(a.scrollTop).toBe(130)
    await history.forward()
    expect(shown.activeFile).toBe('B.md')
    expect(b.scrollTop).toBe(42)
    await history.forward()
    expect(b.scrollTop).toBe(380)
    expect(history.hasForward).toBe(false)
  })

  it('merkt beim Link zum vorhandenen Feld den Ursprung, lässt reine Fokuswechsel aber zusammen', async () => {
    const { shown, history } = await start({ app: { missingFiles: async () => [] } })
    const open = useOpenFile()
    await useViewOpenStore().showFile('A.md')
    const pane = shown.activePane!
    await open('B.md', undefined, pane, 'beside')
    const other = shown.activePane!
    expect(other).not.toBe(pane)
    await open('A.md', undefined, other, 'here')
    expect(shown.activeFile).toBe('A.md')
    await history.back()
    expect(shown.activeFile).toBe('B.md')
    expect(shown.panes).toHaveLength(2)
    await history.forward()
    expect(shown.activeFile).toBe('A.md')
    expect(shown.panes).toHaveLength(2)
  })

  it.each([true, false])(
    'entfernt beim Zurück nur die gelöschte Datei und behält die Lesestelle ihres Nachbarn (gelöschte Vorschau fertig: %s)',
    async (ready) => {
      const { shown, history } = await start({ app: { missingFiles: async () => ['weg.md'] } })
      const positions = useReadingPositionsStore()
      const open = useOpenFile()
      await useViewOpenStore().showFile('A.md')
      const reader = document.createElement('div')
      positions.attach('A.md', reader)
      reader.scrollTop = 135
      await open('weg.md', undefined, shown.activePane, 'beside')
      const gone = document.createElement('div')
      if (ready) positions.attach('weg.md', gone)
      gone.scrollTop = 246
      await open('C.md', undefined, shown.activePane, 'beside')
      expect(shown.panes).toHaveLength(3)
      reader.scrollTop = 0
      gone.scrollTop = 0
      await history.back()
      expect(shown.panes).toHaveLength(1)
      expect(shown.activeFile).toBe('A.md')
      expect(reader.scrollTop).toBe(135)
      expect(gone.scrollTop).toBe(0)
      // Geteilt wurde der lose Tab zum Workspace-Tab: Das Raster davor kommt nicht in ihn zurück (app-rahmen/96).
      expect(history.hasBack).toBe(false)
      await history.forward()
      expect(shown.panes).toHaveLength(2)
      expect(shown.activeFile).toBe('C.md')
      expect(useViewTabsStore().paneOfFile('weg.md')).toBeUndefined()
    }
  )

  it('behält das aktuelle Dokument, falls der frühere Lesestand nicht mehr existiert', async () => {
    const { shown, history } = await start({ app: { missingFiles: async () => ['A.md'] } })
    await useViewOpenStore().showFile('A.md')
    useReadingPositionsStore().attach('A.md', document.createElement('div'))
    await useOpenFile()('B.md', undefined, shown.activePane, 'here')
    await history.back()
    expect(shown.activeFile).toBe('B.md')
    expect(history.hasForward).toBe(false)
  })

  it('Vor zu einer Datei, die es nicht mehr gibt, landet beim Raster', async () => {
    const missingFiles = vi.fn(() => Promise.resolve(['a.md']))
    const { shown, history } = await start({ app: { missingFiles } })
    await useViewOpenStore().showFile('a.md')
    await flushPromises()
    await history.back()
    await flushPromises()
    expect(shown.activeFile).toBeUndefined()
    await history.forward()
    await flushPromises()
    expect(missingFiles).toHaveBeenCalledWith(['a.md'])
    expect(shown.activeFile).toBeUndefined()
  })

  it('scheitert die Nachfrage nach fehlenden Dateien, gelten alle als da', async () => {
    const missingFiles = vi.fn(() => Promise.reject(new Error('weg')))
    const { shown, history } = await start({ app: { missingFiles } })
    await useViewOpenStore().showFile('a.md')
    await flushPromises()
    await history.back()
    await flushPromises()
    await history.forward()
    await flushPromises()
    expect(shown.activeFile).toBe('a.md')
  })

  it.each(['Knopf verliert Fokus', 'anderer Knopf', 'andere Ansicht', 'neuer Wunsch'] as const)(
    'letztes Vor wartet auf die Pfadprüfung (%s)',
    async (change) => {
      let answer!: (missing: string[]) => void
      const pending = new Promise<string[]>((resolve) => (answer = resolve))
      const missingFiles = vi.fn(() => pending)
      const { wrapper, shown, history } = await start({ app: { missingFiles } }, true)
      await useViewOpenStore().showFile('a.md')
      await history.back()
      expect(shown.activeFile).toBeUndefined()
      const forward = wrapper.get<HTMLButtonElement>('button.history-forward')
      forward.element.focus()
      expect(document.activeElement).toBe(forward.element)

      await forward.trigger('click')
      expect(missingFiles).toHaveBeenCalledExactlyOnceWith(['a.md'])
      expect(forward.element.disabled).toBe(true)
      // Chromium entfernt den Fokus beim Deaktivieren; happy-dom braucht den Aufruf davor.
      forward.element.disabled = false
      forward.element.blur()
      forward.element.disabled = true
      expect(document.activeElement).toBe(document.body)

      if (change === 'anderer Knopf') {
        const back = wrapper.get<HTMLButtonElement>('button.history-back').element
        back.focus()
        expect(document.activeElement).toBe(back)
      }
      if (change === 'andere Ansicht') await useViewOpenStore().showFile('b.md')
      if (change === 'neuer Wunsch') useTerminalsStore().newFocusIntent(false)
      answer([])
      await flushPromises()

      const expected = change === 'Knopf verliert Fokus' ? 'a.md' : change === 'andere Ansicht' ? 'b.md' : undefined
      expect(shown.activeFile).toBe(expected)
    }
  )

  it('läuft die Session in einem anderen Fenster, geht es dorthin und hier bleibt alles', async () => {
    const showElsewhere = vi.fn(() => Promise.resolve({ permit: 1 }))
    const focusElsewhere = vi.fn(() => Promise.resolve(true))
    const { shown, history } = await start({ terminal: { showElsewhere, focusElsewhere } })
    history.record(openView({ kind: 'session', id: sid('fremd'), reading: false }))
    history.record({ kind: 'features' })
    await history.back()
    await flushPromises()
    expect(showElsewhere).toHaveBeenCalledWith('fremd')
    expect(focusElsewhere).toHaveBeenCalledExactlyOnceWith(1)
    expect(shown.view).toEqual({ kind: 'grid' })
  })

  it('jeder Tab geht seinen eigenen Verlauf; ein Wechsel des Tabs ist kein Schritt (app-rahmen/96)', async () => {
    const { shown, history } = await start({ app: { missingFiles: async () => [] } })
    await shown.navigate({ type: 'page', kind: 'archive' })
    await useViewOpenStore().showFile('a.md')
    const loose = useViewTabsStore().tabs.front
    expect(history.hasBack).toBe(true)
    await useViewTabsStore().newWorkspaceTab()
    const workspace = useViewTabsStore().tabs.front
    expect(workspace).not.toBe(loose)
    expect(history.hasBack).toBe(false)
    await useViewTabsStore().showTab(loose)
    expect(history.hasBack).toBe(true)
    await history.back()
    expect(useViewTabsStore().tabs.front).toBe(loose)
    expect(shown.view).toEqual({ kind: 'archive' })
    await history.back()
    expect(shown.view).toEqual({ kind: 'grid' })
    expect(history.hasBack).toBe(false)
    await useViewTabsStore().showTab(workspace)
    expect(history.hasBack).toBe(false)
    expect(history.hasForward).toBe(false)
    await useViewTabsStore().showTab(loose)
    expect(history.hasForward).toBe(true)
    await history.forward()
    expect(shown.view).toEqual({ kind: 'archive' })
  })

  it('Schließen verwirft den Verlauf des Tabs; der neue lose Tab beginnt von vorn', async () => {
    const { shown, history } = await start()
    await shown.navigate({ type: 'page', kind: 'archive' })
    await useViewTabsStore().closeTab(useViewTabsStore().tabs.front)
    expect(shown.view).toEqual({ kind: 'grid' })
    expect(history.hasBack).toBe(false)
  })

  it('die Maustasten Zurück und Vor gehen im Verlauf, andere nicht; ausgehängt nichts mehr', async () => {
    const { history } = await start()
    await useViewOpenStore().showFile('a.md')
    await flushPromises()
    const back = vi.spyOn(history, 'back')
    const forward = vi.spyOn(history, 'forward')
    const other = new MouseEvent('mouseup', { button: 1, cancelable: true })
    window.dispatchEvent(other)
    expect([back, forward].map((spy) => spy.mock.calls.length)).toEqual([0, 0])
    expect(other.defaultPrevented).toBe(false)
    const mouse = new MouseEvent('mouseup', { button: 3, cancelable: true })
    window.dispatchEvent(mouse)
    window.dispatchEvent(new MouseEvent('mouseup', { button: 4 }))
    expect([back, forward].map((spy) => spy.mock.calls.length)).toEqual([1, 1])
    expect(mouse.defaultPrevented).toBe(true)

    mounted?.unmount()
    mounted = undefined
    window.dispatchEvent(new MouseEvent('mouseup', { button: 3 }))
    expect(back).toHaveBeenCalledOnce()
  })
})
