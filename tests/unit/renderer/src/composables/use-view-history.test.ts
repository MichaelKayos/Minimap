import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import { useViewHistory } from '@src/renderer/src/composables/use-view-history'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { sid } from '@tests/fakes/session-id'

const Host = defineComponent({
  setup() {
    useViewHistory()
    return () => h('div')
  }
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function start(api: FakeApiOverrides = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const mount = mountWithApp(Host, { api, pinia, attach: true })
  mounted = mount.wrapper
  await flushPromises()
  return { api: mount.api, shown: useViewStore(), history: useViewHistoryStore() }
}

describe('useViewHistory (app-rahmen/30)', () => {
  it('hält die Ansicht beim Einhängen fest und jeden Wechsel danach', async () => {
    const { shown, history } = await start()
    expect(history.hasBack).toBe(false)
    await shown.showFile('a.md')
    await flushPromises()
    expect(history.hasBack).toBe(true)
  })

  it('Vor zu einer Datei, die es nicht mehr gibt, landet beim Raster', async () => {
    const missingFiles = vi.fn(() => Promise.resolve(['a.md']))
    const { shown, history } = await start({ app: { missingFiles } })
    await shown.showFile('a.md')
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
    await shown.showFile('a.md')
    await flushPromises()
    await history.back()
    await flushPromises()
    await history.forward()
    await flushPromises()
    expect(shown.activeFile).toBe('a.md')
  })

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

  it('die Maustasten Zurück und Vor gehen im Verlauf, andere nicht; ausgehängt nichts mehr', async () => {
    const { shown, history } = await start()
    await shown.showFile('a.md')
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
