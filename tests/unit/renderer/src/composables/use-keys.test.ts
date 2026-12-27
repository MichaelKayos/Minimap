import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import { uiCommands, type Command, type UiCommandId } from '@src/shared/commands'
import { acceleratorOf } from '@src/shared/command-keys'
import { useKeys } from '@src/renderer/src/composables/use-keys'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useFakeApi } from '../../../api-module'
import { createFakeApi } from '../../../fake-api'

const scopes: EffectScope[] = []
beforeEach(() => {
  setActivePinia(createPinia())
  useFakeApi(createFakeApi({ host: { id: 'win32' } }))
})
afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
})

function inScope(run: () => void): void {
  const scope = effectScope()
  scopes.push(scope)
  scope.run(run)
}

const NAMES: Record<string, string> = {
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Esc: 'Escape'
}

/** Das Ereignis, das die Taste aus dem Register auf diesem System schickt. */
function pressOf(accelerator: string, target: EventTarget = document.body): KeyboardEvent {
  const parts = accelerator.split('+')
  const key = parts.pop()!
  const event = new KeyboardEvent('keydown', {
    key: NAMES[key] ?? (key.length === 1 ? key.toLowerCase() : key),
    ctrlKey: parts.includes('Control'),
    metaKey: parts.includes('Command'),
    altKey: parts.includes('Alt'),
    shiftKey: parts.includes('Shift'),
    bubbles: true,
    cancelable: true
  })
  target.dispatchEvent(event)
  return event
}

/** Jeder Befehl der Oberfläche, dessen Taste ein Handler bekommt. */
const withKeys = (Object.keys(uiCommands) as UiCommandId[]).filter((id) => {
  const command: Command<void> = uiCommands[id]
  return command.keys !== undefined && command.scope !== undefined
})

describe('useKeys: Tasten aus dem Register (app-rahmen/49)', () => {
  it.each(['darwin', 'win32', 'linux'] as const)('die Taste aus dem Register löst den Handler aus (%s)', (host) => {
    useFakeApi(createFakeApi({ host: { id: host } }))
    expect(withKeys.length).toBeGreaterThan(5)
    for (const id of withKeys) {
      const handler = vi.fn()
      inScope(() => useKeys({ [id]: handler }))
      const command: Command<void> = uiCommands[id]
      const event = pressOf(acceleratorOf(command.keys!, host))
      expect([id, handler.mock.calls.length, event.defaultPrevented]).toEqual([id, 1, true])
      expect(handler).toHaveBeenCalledWith({ target: document.body })
      for (const scope of scopes.splice(0)) scope.stop()
    }
  })

  it('ein Handler mit `false` lässt die Taste weitergehen', () => {
    const later = vi.fn()
    inScope(() => useKeys({ 'sessions-search': () => false }))
    inScope(() => useKeys({ 'sessions-search': later }))
    pressOf('Control+F')
    expect(later).toHaveBeenCalledOnce()
  })

  it('was ein anderer schon genommen hat, bleibt bei ihm; im Erfassen kommt die Taste nicht mehr beim Element an', () => {
    const first = vi.fn()
    const second = vi.fn()
    inScope(() => useKeys({ 'sessions-search': first }, { capture: true }))
    inScope(() => useKeys({ 'features-search': second }))
    const element = document.createElement('div')
    document.body.append(element)
    const onElement = vi.fn()
    element.addEventListener('keydown', onElement)
    pressOf('Control+F', element)
    expect(first).toHaveBeenCalledOnce()
    expect(second).not.toHaveBeenCalled()
    expect(onElement).not.toHaveBeenCalled()
    element.remove()
  })

  it('unter einem Overlay kommt die Taste nicht an', () => {
    const handler = vi.fn()
    inScope(() => useKeys({ 'board-filter': handler }))
    useOverlaysStore().open('dialog')
    pressOf('/')
    expect(handler).not.toHaveBeenCalled()
  })
})
