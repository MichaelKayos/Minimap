import { describe, expect, it, vi } from 'vitest'
import type { TerminalPaste } from '@src/renderer/src/terminal/terminal-actions'
import { pasteAllowed, terminalActionRunner } from '@src/renderer/src/terminal/terminal-actions'
import type { TerminalAction } from '@src/renderer/src/terminal/terminal-keys'

// Was eigene Tasten und der Rechtsklick tun (terminal/79, infrastructure/27).

function setup(content: unknown = { kind: 'text', text: 'kopiert' }, overrides: Partial<TerminalPaste> = {}) {
  const services = {
    write: vi.fn(),
    selection: () => 'markiert',
    clearSelection: vi.fn(),
    copy: vi.fn(),
    readPaste: vi.fn(async () => content as never)
  }
  const clipboard = { allowed: () => true, intent: () => () => true, insert: vi.fn(), ...overrides }
  const perform = terminalActionRunner(services)
  const run = (action: TerminalAction, alive = true) =>
    perform(action, { alive: () => alive, menuAllowed: () => true, clipboard })
  return { services, clipboard, run }
}

describe('terminalActionRunner', () => {
  it('schickt Zeichen an die PTY', async () => {
    const { services, run } = setup()
    await run({ kind: 'send', data: '\n' })
    expect(services.write).toHaveBeenCalledExactlyOnceWith('\n')
  })

  it('kopiert die Markierung und hebt sie auf', async () => {
    const { services, run } = setup()
    await run({ kind: 'copy' })
    expect(services.copy).toHaveBeenCalledExactlyOnceWith('markiert')
    expect(services.clearSelection).toHaveBeenCalledOnce()
  })

  it('tut nichts, wenn das Terminal nicht mehr zur Hülle gehört', async () => {
    const { services, run } = setup()
    for (const action of [{ kind: 'send', data: 'x' }, { kind: 'copy' }, { kind: 'paste' }] as const)
      await run(action, false)
    expect(services.write).not.toHaveBeenCalled()
    expect(services.copy).not.toHaveBeenCalled()
    expect(services.readPaste).not.toHaveBeenCalled()
  })

  it('übergeht Tasten ohne eigene Aktion', async () => {
    const { services, run } = setup()
    for (const kind of ['pass', 'ignore', 'menu'] as const) await run({ kind })
    expect(services.readPaste).not.toHaveBeenCalled()
    expect(services.write).not.toHaveBeenCalled()
  })

  it('fügt Text der Zwischenablage ein', async () => {
    const { clipboard, run } = setup()
    await run({ kind: 'paste' })
    expect(clipboard.insert).toHaveBeenCalledExactlyOnceWith('kopiert')
  })

  it('ein Bild geht als Taste ans Programm, wenn die Art sie kennt; sonst nur der Hinweis', async () => {
    const withKey = setup({ kind: 'image' }, { imageKey: '\x1bv' })
    await withKey.run({ kind: 'paste' })
    expect(withKey.services.write).toHaveBeenCalledExactlyOnceWith('\x1bv')
    const notice = vi.fn()
    const without = setup({ kind: 'image' }, { notice })
    await without.run({ kind: 'paste' })
    expect(notice).toHaveBeenCalledOnce()
    expect(without.services.write).not.toHaveBeenCalled()
    // Ohne Hinweis bleibt es still.
    await expect(setup({ kind: 'nothing' }).run({ kind: 'paste' })).resolves.toBeUndefined()
  })

  it('liest die Zwischenablage nicht, solange Einfügen nicht gilt', async () => {
    const { services, clipboard, run } = setup(undefined, { allowed: () => false })
    await run({ kind: 'paste' })
    expect(services.readPaste).not.toHaveBeenCalled()
    expect(clipboard.insert).not.toHaveBeenCalled()
  })

  it('fragt den Fokuswunsch vor dem Lesen und verwirft das Einfügen, wenn er danach nicht mehr gilt', async () => {
    const order: string[] = []
    const { services, clipboard, run } = setup(undefined, {
      intent: () => (order.push('Wunsch'), () => false)
    })
    services.readPaste.mockImplementationOnce(
      async () => (order.push('gelesen'), { kind: 'text', text: 'alt' }) as never
    )
    await run({ kind: 'paste' })
    expect(order).toEqual(['Wunsch', 'gelesen'])
    expect(clipboard.insert).not.toHaveBeenCalled()
  })
})

describe('pasteAllowed: wann Strg+V und der Rechtsklick einfügen', () => {
  const free = { fullscreen: true, hasKeys: true, covered: false, running: true }

  it.each([
    [free, true],
    [{ ...free, fullscreen: false }, false],
    [{ ...free, hasKeys: false }, false],
    [{ ...free, covered: true }, false],
    [{ ...free, running: false }, false]
  ])('%o → %s', (state, allowed) => {
    expect(pasteAllowed(state)).toBe(allowed)
  })
})
