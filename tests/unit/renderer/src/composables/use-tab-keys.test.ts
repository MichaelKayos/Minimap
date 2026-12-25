import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import { useTabKeys } from '@src/renderer/src/composables/use-tab-keys'
import type { TabKey } from '@src/renderer/src/frame/tab-keys'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useFakeApi } from '../../../api-module'
import { createFakeApi } from '../../../fake-api'

const scopes: EffectScope[] = []
let terminal: HTMLElement
let input: HTMLElement
beforeEach(() => {
  setActivePinia(createPinia())
  document.body.innerHTML = '<div class="xterm"><textarea></textarea></div><input>'
  terminal = document.querySelector('.xterm textarea')!
  input = document.querySelector('input')!
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  document.body.innerHTML = ''
})

/** Hängt die Tasten der Tabs ein; `reached` zählt, was beim Element (xterm.js) ankommt. */
function setUp(host: 'darwin' | 'win32' | 'linux') {
  useFakeApi(createFakeApi({ host: { id: host } }))
  const run = vi.fn<(key: TabKey) => void>()
  const reached = vi.fn()
  terminal.addEventListener('keydown', reached)
  input.addEventListener('keydown', reached)
  const scope = effectScope()
  scopes.push(scope)
  scope.run(() => useTabKeys(run))
  return { run, reached }
}

function press(target: HTMLElement, key: string, more: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })
  target.dispatchEvent(event)
  return event
}

describe('useTabKeys: die Tasten der Tabs vor dem Terminal (app-rahmen/98)', () => {
  it.each(['darwin', 'win32', 'linux'] as const)(
    'Strg+Tab erreicht das Terminal nicht und wechselt den Tab (%s)',
    (host) => {
      const { run, reached } = setUp(host)
      const event = press(terminal, 'Tab', { ctrlKey: true })
      expect(run).toHaveBeenCalledWith({ command: 'nextTab' })
      expect(event.defaultPrevented).toBe(true)
      expect(reached).not.toHaveBeenCalled()
      press(terminal, 'PageUp', { ctrlKey: true })
      expect(run).toHaveBeenLastCalledWith({ command: 'previousTab' })
    }
  )

  it('unter Windows gehen Strg+1 und Strg+T im Terminal an die CLI, außerhalb zeigen sie Tab 1 und öffnen einen Tab', () => {
    const { run, reached } = setUp('win32')
    press(terminal, '1', { ctrlKey: true })
    press(terminal, 't', { ctrlKey: true })
    expect(run).not.toHaveBeenCalled()
    expect(reached).toHaveBeenCalledTimes(2)
    press(input, '1', { ctrlKey: true })
    press(input, 't', { ctrlKey: true })
    expect(run.mock.calls).toEqual([[{ index: 0 }], [{ command: 'newTab' }]])
  })

  it('unter macOS wirken Cmd+1 und Cmd+T auch im Terminal', () => {
    const { run } = setUp('darwin')
    press(terminal, '1', { metaKey: true })
    press(terminal, 't', { metaKey: true })
    expect(run.mock.calls).toEqual([[{ index: 0 }], [{ command: 'newTab' }]])
  })

  it('gehalten öffnet Mod+T nur einen Tab; Strg+Tab wechselt weiter', () => {
    const { run } = setUp('linux')
    press(input, 't', { ctrlKey: true, repeat: true })
    press(input, 'Tab', { ctrlKey: true, repeat: true })
    expect(run.mock.calls).toEqual([[{ command: 'nextTab' }]])
  })

  it('unter einem Overlay (der Suche) bleibt Strg+Tab bei ihm', () => {
    const { run } = setUp('win32')
    useOverlaysStore().open('search')
    press(input, 'Tab', { ctrlKey: true })
    expect(run).not.toHaveBeenCalled()
  })
})
