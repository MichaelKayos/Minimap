import { describe, expect, it } from 'vitest'
import { blinkFollowsMotion, terminalDrawingFor, terminalLookFor } from '@src/renderer/src/terminal/terminal-look'

const ansi = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']
const allColors = [...ansi, ...ansi.map((name) => `bright${name[0]!.toUpperCase()}${name.slice(1)}`)]

describe('Aussehen der Terminals', () => {
  it('legt alle Farben selbst fest, statt die Vorgaben von xterm.js zu nehmen', () => {
    const { theme } = terminalLookFor({ id: 'darwin' })
    for (const name of ['background', 'foreground', 'cursor', 'cursorAccent', 'selectionBackground', ...allColors]) {
      expect(theme, name).toHaveProperty(name, expect.stringMatching(/^#[\da-f]{6}([\da-f]{2})?$/i))
    }
  })

  it('nimmt unter macOS Menlo und kennt keine ConPTY', () => {
    const look = terminalLookFor({ id: 'darwin' })
    expect(look.fontFamily).toMatch(/^Menlo,/)
    expect(look).not.toHaveProperty('windowsPty')
  })

  it('nimmt unter Windows eine Schrift, die es dort gibt, und sagt xterm.js, dass ConPTY dahinter liegt', () => {
    const look = terminalLookFor({ id: 'win32', windowsBuild: 26300 })
    expect(look.fontFamily).toMatch(/^"Cascadia Mono", Consolas,/)
    expect(look.windowsPty).toEqual({ backend: 'conpty', buildNumber: 26300 })
  })

  it('lässt die Schreibmarke blinken, außer das System will weniger Bewegung (terminal/26)', () => {
    for (const id of ['darwin', 'win32', 'linux'] as const) {
      expect(terminalLookFor({ id }, false).cursorBlink, id).toBe(true)
      expect(terminalLookFor({ id }, true).cursorBlink, id).toBe(false)
    }
  })
})

/** Eine Abfrage wie `matchMedia('(prefers-reduced-motion: reduce)')`, die der Test umschaltet. */
function motionQuery(reduce: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>()
  return {
    matches: reduce,
    addEventListener: (_type: 'change', listener: (event: { matches: boolean }) => void) => listeners.add(listener),
    removeEventListener: (_type: 'change', listener: (event: { matches: boolean }) => void) =>
      listeners.delete(listener),
    set(next: boolean) {
      this.matches = next
      for (const listener of listeners) listener({ matches: next })
    },
    get listening() {
      return listeners.size
    }
  }
}

/** Die Attrappe kann nur, was `blinkFollowsMotion` von einer `MediaQueryList` braucht. */
const asMediaQuery = (query: ReturnType<typeof motionQuery>): MediaQueryList => query as unknown as MediaQueryList

describe('Schreibmarke und weniger Bewegung (terminal/27)', () => {
  it('hört auf zu blinken, wenn das System danach weniger Bewegung will, und blinkt wieder ohne den Wunsch', () => {
    const query = motionQuery(false)
    const terminal = { options: { cursorBlink: true } }
    blinkFollowsMotion(terminal, asMediaQuery(query))
    query.set(true)
    expect(terminal.options.cursorBlink).toBe(false)
    query.set(false)
    expect(terminal.options.cursorBlink).toBe(true)
  })

  it('gleicht beim Anmelden an den Stand der Abfrage an und hört nach dem Abmelden nicht mehr zu', () => {
    const query = motionQuery(true)
    const terminal = { options: { cursorBlink: true } }
    const stop = blinkFollowsMotion(terminal, asMediaQuery(query))
    expect(terminal.options.cursorBlink).toBe(false)
    stop()
    expect(query.listening).toBe(0)
    query.set(false)
    expect(terminal.options.cursorBlink).toBe(false)
  })
})

describe('Wie die Terminals zeichnen', () => {
  it('unter macOS im DOM mit der Schrift des Systems', () => {
    const drawing = terminalDrawingFor({ id: 'darwin' })
    expect(drawing.font).toBeUndefined()
    expect(Math.floor((428 - 30 - 4) / (7.83 * drawing.previewScale))).toBeGreaterThanOrEqual(80)
    expect(terminalLookFor({ id: 'darwin' }).fontFamily).toBe('Menlo, monospace')
  })

  it.each([
    { id: 'win32', system: 'Windows' },
    { id: 'linux', system: 'Linux' }
  ] as const)('unter $system im DOM mit mitgelieferter Cascadia Mono', ({ id }) => {
    const drawing = terminalDrawingFor({ id })
    expect(drawing.font?.family).toBe('Cascadia Mono')
    expect(drawing.font?.source).toMatch(/CascadiaMono.*\.woff2/)
    // Die mitgelieferte Schrift steht in der Schriftfolge vorn.
    expect(terminalLookFor({ id }).fontFamily).toMatch(/^"Cascadia Mono",/)
  })
})
