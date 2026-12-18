import { describe, expect, it, vi } from 'vitest'
import { createPress } from '@src/main/adapters/electron/guest-press'
import type { GuestCommand } from '@src/main/adapters/electron/guest-inspect'

const node = { tabId: 't1', documentEpoch: 1, backendNodeId: 7 }

function pressWith(answers: Record<string, unknown>) {
  const command = vi.fn(async (_document: unknown, method: string, _params: object) => answers[method] ?? {})
  return { press: createPress(command as unknown as GuestCommand), command }
}

describe('Klick im Prüftab (design-studio/20)', () => {
  it('löst den Knoten auf und klickt ihn mit Nutzergeste', async () => {
    const { press, command } = pressWith({
      'DOM.resolveNode': { object: { objectId: 'o1' } },
      'Runtime.callFunctionOn': {}
    })
    expect(await press(node)).toBe(true)
    expect(command.mock.calls.map(([, method, params]) => [method, params])).toEqual([
      ['DOM.resolveNode', { backendNodeId: 7 }],
      ['Runtime.callFunctionOn', expect.objectContaining({ objectId: 'o1', userGesture: true })]
    ])
  })

  it('gibt die Ablehnung beim Auflösen weiter und klickt nicht', async () => {
    const { press, command } = pressWith({ 'DOM.resolveNode': { reason: 'stale-document' } })
    expect(await press(node)).toEqual({ reason: 'stale-document' })
    expect(command).toHaveBeenCalledTimes(1)
  })

  it('scheitert ohne Objekt-ID', async () => {
    const { press } = pressWith({ 'DOM.resolveNode': { object: {} } })
    expect(await press(node)).toEqual({ reason: 'failed' })
  })

  it('gibt die Ablehnung beim Klicken weiter', async () => {
    const { press } = pressWith({
      'DOM.resolveNode': { object: { objectId: 'o1' } },
      'Runtime.callFunctionOn': { reason: 'stale-document' }
    })
    expect(await press(node)).toEqual({ reason: 'stale-document' })
  })

  it('scheitert, wenn die Seite beim Klick eine Ausnahme wirft', async () => {
    const { press } = pressWith({
      'DOM.resolveNode': { object: { objectId: 'o1' } },
      'Runtime.callFunctionOn': { exceptionDetails: { text: 'kaputt' } }
    })
    expect(await press(node)).toEqual({ reason: 'failed' })
  })
})
