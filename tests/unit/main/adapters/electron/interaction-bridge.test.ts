import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { GUEST_MESSAGES_PER_SECOND, installBridge } from '@src/main/adapters/electron/interaction-bridge'
import { BRIDGE_BINDING } from '@src/shared/interactions/guest-bridge'

const selection = JSON.stringify({ v: 1, kind: 'selection', selection: { questionId: 'q1', optionIds: ['a'] } })

function fakeContents() {
  return {
    debugger: Object.assign(new EventEmitter(), {
      sendCommand: vi.fn(async (method: string): Promise<object> =>
        method === 'Page.getFrameTree' ? { frameTree: { frame: { id: 'haupt' } } } : {}
      )
    })
  }
}

/** Ein Gast mit Brücke und zwei Standardkontexten: 1 im Hauptrahmen, 2 in einem Unterrahmen. */
async function bridged() {
  const contents = fakeContents()
  const deliver = vi.fn()
  expect(await installBridge(contents as never, deliver)).toBe(true)
  const cdp = (method: string, params: object) => contents.debugger.emit('message', {}, method, params)
  cdp('Runtime.executionContextCreated', { context: { id: 1, auxData: { isDefault: true, frameId: 'haupt' } } })
  cdp('Runtime.executionContextCreated', { context: { id: 2, auxData: { isDefault: true, frameId: 'kind' } } })
  cdp('Runtime.executionContextCreated', { context: { id: 3, auxData: { isDefault: false, frameId: 'haupt' } } })
  const call = (executionContextId: number, payload = selection, name = BRIDGE_BINDING) =>
    cdp('Runtime.bindingCalled', { name, payload, executionContextId })
  return { contents, deliver, cdp, call }
}

describe('Rückweg aus dem Interaktionsgast (Auftrag 03)', () => {
  it('meldet eine Auswahl aus dem Hauptrahmen als Vorschlag', async () => {
    const { deliver, call } = await bridged()
    call(1)
    expect(deliver).toHaveBeenCalledExactlyOnceWith({ kind: 'selection', questionId: 'q1', optionIds: ['a'] })
  })

  it('verwirft Unterrahmen, isolierte Welten, fremde Bindungen und Ungültiges', async () => {
    const { deliver, call } = await bridged()
    call(2)
    call(3)
    call(9)
    call(1, selection, 'andere')
    call(1, JSON.stringify({ v: 1, kind: 'answer', payload: { a: 1 } }))
    expect(deliver).not.toHaveBeenCalled()
  })

  it('verwirft Kontexte eines alten Dokuments', async () => {
    const { deliver, call, cdp } = await bridged()
    cdp('Runtime.executionContextsCleared', {})
    call(1)
    cdp('Runtime.executionContextCreated', { context: { id: 4, auxData: { isDefault: true, frameId: 'haupt' } } })
    cdp('Runtime.executionContextDestroyed', { executionContextId: 4 })
    call(4)
    expect(deliver).not.toHaveBeenCalled()
  })

  it('folgt dem Hauptrahmen nach einer Navigation', async () => {
    const { deliver, call, cdp } = await bridged()
    cdp('Page.frameNavigated', { frame: { id: 'kind', parentId: 'haupt' } })
    call(1)
    cdp('Page.frameNavigated', { frame: { id: 'neu' } })
    call(1)
    cdp('Runtime.executionContextCreated', { context: { id: 5, auxData: { isDefault: true, frameId: 'neu' } } })
    call(5)
    // Der Unterrahmen ändert nichts; nach der Navigation zählt nur der neue Hauptrahmen.
    expect(deliver).toHaveBeenCalledTimes(2)
  })

  it('schickt alle Befehle, bevor eine Antwort kommt: Vor dem ersten Laden wartet CDP auf den Renderer', () => {
    const contents = fakeContents()
    contents.debugger.sendCommand.mockImplementation(() => new Promise(() => undefined))
    void installBridge(contents as never, vi.fn())
    expect(contents.debugger.sendCommand.mock.calls.map(([method]) => method)).toEqual([
      'Page.enable',
      'Page.setInterceptFileChooserDialog',
      'Runtime.addBinding',
      'Page.getFrameTree',
      'Runtime.enable'
    ])
  })

  it('meldet ein Scheitern statt halb gesetzter Regeln und setzt bei neuem Anhängen neu', async () => {
    const contents = fakeContents()
    contents.debugger.sendCommand.mockRejectedValueOnce(new Error('gelöst'))
    expect(await installBridge(contents as never, vi.fn())).toBe(false)
    contents.debugger.sendCommand.mockResolvedValue({})
    expect(await installBridge(contents as never, vi.fn())).toBe(false)
    contents.debugger.sendCommand.mockImplementation(async (method: string) =>
      method === 'Page.getFrameTree' ? { frameTree: { frame: { id: 'haupt' } } } : {}
    )
    const deliver = vi.fn()
    expect(await installBridge(contents as never, deliver)).toBe(true)
    expect(contents.debugger.listenerCount('message')).toBe(1)
    contents.debugger.emit('message', {}, 'Runtime.executionContextCreated', {
      context: { id: 1, auxData: { isDefault: true, frameId: 'haupt' } }
    })
    contents.debugger.emit('message', {}, 'Runtime.bindingCalled', {
      name: BRIDGE_BINDING,
      payload: selection,
      executionContextId: 1
    })
    expect(deliver).toHaveBeenCalledOnce()
  })
})

describe('Rückweg gedrosselt', () => {
  it('nimmt je Sekunde höchstens GUEST_MESSAGES_PER_SECOND Nachrichten an, danach wieder', async () => {
    vi.useFakeTimers()
    try {
      const { deliver, call } = await bridged()
      for (let index = 0; index < 500; index++) call(1)
      expect(deliver).toHaveBeenCalledTimes(GUEST_MESSAGES_PER_SECOND)
      vi.advanceTimersByTime(1_000)
      call(1)
      expect(deliver).toHaveBeenCalledTimes(GUEST_MESSAGES_PER_SECOND + 1)
    } finally {
      vi.useRealTimers()
    }
  })
})
