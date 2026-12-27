import { it, expect, vi } from 'vitest'
import { createGuestControl } from '@src/main/adapters/electron/guest-control'
import { createPress } from '@src/main/adapters/electron/guest-press'
import type { GuestCommand } from '@src/main/adapters/electron/guest-inspect'
const doc = { tabId: 'test', documentEpoch: 1 }
function setup() {
  const command = vi.fn().mockResolvedValue({})
  const apply = vi.fn()
  const visible = vi.fn(() => true)
  const interact = createGuestControl(command, () => ({ width: 800, height: 600 }), visible, apply)
  return { command, interact, apply, visible }
}
const input = { kind: 'type', node: 3, text: 'Zeichen " und \\' } as const
it('übergibt Text getrennt vom festen CDP-Aufruf und verlangt die Bestätigung des Feldes', async () => {
  const { command, interact } = setup()
  const node = { object: { objectId: 'target' } }
  command.mockResolvedValueOnce(node).mockResolvedValueOnce({ result: { value: true } })
  expect(await interact(doc, input, () => true)).toBe(true)
  const request = command.mock.calls[1]?.[2]
  expect(request.arguments).toEqual([{ value: input.text }])
  expect(request.functionDeclaration).not.toContain(input.text)
  expect(request.functionDeclaration).toContain('HTMLInputElement')
  command.mockResolvedValueOnce(node).mockResolvedValueOnce({ result: { value: false } })
  expect(await interact(doc, input, () => true)).toHaveProperty('reason')
})
it('prüft den Widerruf nach dem Auflösen des Knotens vor Eingabe und Klick erneut', async () => {
  const { command, interact } = setup()
  let allowed = true
  command.mockImplementation(async () => {
    allowed = false
    return { object: { objectId: 'target' } }
  })
  expect(await interact(doc, input, () => allowed)).toHaveProperty('reason')
  allowed = true
  expect(await createPress(command as GuestCommand)({ ...doc, backendNodeId: 3 }, () => allowed)).toHaveProperty(
    'reason'
  )
  expect(command.mock.calls.map((row) => row[1])).toEqual(['DOM.resolveNode', 'DOM.resolveNode'])
})
it('scrollt ohne Tasteneingabe, prüft die tatsächliche Seitengröße und sperrt verborgene Gäste', async () => {
  const { interact, command, apply, visible } = setup()
  const scroll = { kind: 'scroll', deltaY: 100 } as const
  expect(await interact(doc, scroll, () => true)).toBe(true)
  expect(command).toHaveBeenCalledWith(
    doc,
    'Input.dispatchMouseEvent',
    expect.objectContaining({ type: 'mouseWheel', deltaY: 100 })
  )
  const viewport = { kind: 'viewport', width: 390, height: 844 } as const
  command.mockResolvedValueOnce({}).mockResolvedValueOnce({ result: { value: [390, 844] } })
  expect(await interact(doc, viewport, () => true)).toBe(true)
  expect(command).toHaveBeenCalledWith(
    doc,
    'Runtime.evaluate',
    expect.objectContaining({ expression: '[window.innerWidth,window.innerHeight]', throwOnSideEffect: true })
  )
  expect(apply).toHaveBeenCalledWith(expect.objectContaining({ width: 390, height: 844 }))
  expect(await interact(doc, viewport, () => true)).toHaveProperty('reason')
  visible.mockReturnValue(false)
  expect(await interact(doc, scroll, () => true)).toHaveProperty('reason')
})
it('wählt eine Option über die feste Seitenfunktion mit getrenntem Namen und scrollt an einem Punkt (62)', async () => {
  const { command, interact } = setup()
  command.mockResolvedValueOnce({ object: { objectId: 'liste' } }).mockResolvedValueOnce({ result: { value: true } })
  expect(await interact(doc, { kind: 'select', node: 4, label: 'Österreich' }, () => true)).toBe(true)
  const request = command.mock.calls[1]?.[2]
  expect(request.arguments).toEqual([{ value: 'Österreich' }])
  expect(request.functionDeclaration).toContain('HTMLSelectElement')
  expect(request.functionDeclaration).not.toContain('Österreich')
  command.mockResolvedValueOnce({ object: { objectId: 'liste' } }).mockResolvedValueOnce({ result: { value: false } })
  expect(await interact(doc, { kind: 'select', node: 4, label: 'Schweiz' }, () => true)).toEqual({ reason: 'failed' })
  expect(await interact(doc, { kind: 'scroll', deltaY: -40, at: { x: 100.6, y: 55 } }, () => true)).toBe(true)
  expect(command).toHaveBeenLastCalledWith(
    doc,
    'Input.dispatchMouseEvent',
    expect.objectContaining({ type: 'mouseWheel', x: 100, y: 55, deltaY: -40 })
  )
})
