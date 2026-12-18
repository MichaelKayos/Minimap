import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useGitActionsStore } from '@src/renderer/src/stores/git-actions'
import { useGitSyncStore } from '@src/renderer/src/stores/git-sync'
import GitRunBar from '@src/renderer/src/components/git-bar/GitRunBar.vue'

const xterm = vi.hoisted(() => ({
  instances: [] as {
    written: string[]
    opened: boolean
    disposed: boolean
    type(data: string): void
    resize(cols: number, rows: number): void
  }[]
}))

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 60
    rows = 10
    options: { cursorBlink?: boolean } = {}
    written: string[] = []
    opened = false
    disposed = false
    private onDataListener: ((data: string) => void) | undefined
    private onResizeListener: ((size: { cols: number; rows: number }) => void) | undefined
    constructor() {
      xterm.instances.push(this)
    }
    loadAddon(): void {}
    open(): void {
      this.opened = true
    }
    write(data: string): void {
      this.written.push(data)
    }
    reset(): void {
      this.written.length = 0
    }
    focus(): void {}
    dispose(): void {
      this.disposed = true
    }
    onData(listener: (data: string) => void) {
      this.onDataListener = listener
      return { dispose: () => (this.onDataListener = undefined) }
    }
    onResize(listener: (size: { cols: number; rows: number }) => void) {
      this.onResizeListener = listener
      return { dispose: () => (this.onResizeListener = undefined) }
    }
    type(data: string): void {
      this.onDataListener?.(data)
    }
    resize(cols: number, rows: number): void {
      this.onResizeListener?.({ cols, rows })
    }
  }
}))

vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    ['fit'] = (): void => {}
  }
}))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({ loadTerminalFont: async () => undefined }))
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let unmount: (() => void) | undefined
beforeEach(() => {
  xterm.instances.length = 0
})
afterEach(() => {
  unmount?.()
  unmount = undefined
})

describe('GitRunBar und GitActionTerminal (git-integration/08)', () => {
  it('zeigt den laufenden Befehl mit „Abbrechen“ und klappt bei running.open das xterm-Terminal auf (I6, I17)', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const mounted = mountWithApp(GitRunBar, { pinia })
    unmount = () => mounted.wrapper.unmount()
    const { api, wrapper } = mounted
    const actions = useGitActionsStore()

    actions.running = { requestId: 7, action: { kind: 'push' }, output: 'Enter passphrase: ', open: false }
    await flushPromises()
    expect(wrapper.get('.run-line').text()).toContain('Push')
    expect(wrapper.get('.run-line').text()).toContain('git push')
    expect(wrapper.find('.run-term').exists()).toBe(false)

    await wrapper.get('[data-action="cancel"]').trigger('click')
    expect(api.gitActions.cancel).toHaveBeenCalledWith({ requestId: 7 })

    actions.running = { requestId: 7, action: { kind: 'push' }, output: 'Enter passphrase: ', open: true }
    await flushPromises()
    expect(wrapper.find('.run-term').exists()).toBe(true)
    expect(xterm.instances).toHaveLength(1)
    const term = xterm.instances[0]!
    expect(term.opened).toBe(true)
    expect(term.written).toEqual(['Enter passphrase: '])
    expect(api.gitActions.resize).toHaveBeenCalledWith({ requestId: 7, cols: 60, rows: 10 })

    actions.running = { ...actions.running, output: 'Enter passphrase: ok\r\n' }
    await flushPromises()
    expect(term.written).toEqual(['Enter passphrase: ', 'ok\r\n'])

    term.type('secret\r')
    expect(api.gitActions.input).toHaveBeenCalledWith({ requestId: 7, data: 'secret\r' })

    term.resize(72, 12)
    expect(api.gitActions.resize).toHaveBeenLastCalledWith({ requestId: 7, cols: 72, rows: 12 })
  })

  it('zeigt Fehler mit Grund als Wort (inkl. diverged und commitKept) und lässt sich schließen', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const mounted = mountWithApp(GitRunBar, { pinia })
    unmount = () => mounted.wrapper.unmount()
    const { wrapper } = mounted
    const sync = useGitSyncStore()

    sync.failure = { action: { kind: 'pull', mode: 'ff-only' }, reason: 'diverged' }
    await flushPromises()
    expect(wrapper.get('.run-line.failed').text()).toContain('Pull')
    expect(wrapper.get('.run-line.failed').text()).toContain('Auseinandergelaufen')

    sync.failure = { action: { kind: 'push' }, reason: 'failed', commitKept: true }
    await flushPromises()
    expect(wrapper.get('.run-line.failed').text()).toContain('Fehlgeschlagen')
    expect(wrapper.get('.run-line.failed').text()).toContain('Commit blieb bestehen')

    sync.failure = { action: { kind: 'push' }, reason: 'rejected' }
    await flushPromises()
    expect(wrapper.get('.run-line.failed').text()).toContain('Push abgewiesen')
    expect(wrapper.get('.run-line.failed').text()).not.toContain('Terminal')
    await wrapper.get('.dismiss').trigger('click')
    await flushPromises()
    expect(wrapper.find('.run-line').exists()).toBe(false)
  })
})
