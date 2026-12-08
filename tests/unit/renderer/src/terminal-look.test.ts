import { describe, expect, it } from 'vitest'
import { terminalDrawingFor, terminalLookFor } from '../../../../src/renderer/src/terminal-look'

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
})

describe('Wie die Terminals zeichnen', () => {
  it('unter macOS mit WebGL und der Schrift des Systems wie bisher', () => {
    expect(terminalDrawingFor({ id: 'darwin' })).toEqual({ webgl: true })
  })

  it('unter Windows ohne WebGL, damit Kachel und Vollbild dieselbe Spaltenzahl haben, und mit mitgelieferter Cascadia Mono', () => {
    const drawing = terminalDrawingFor({ id: 'win32' })
    expect(drawing.webgl).toBe(false)
    expect(drawing.font?.family).toBe('Cascadia Mono')
    expect(drawing.font?.source).toMatch(/CascadiaMono.*\.woff2/)
    // Die mitgelieferte Schrift steht in der Schriftfolge vorn.
    expect(terminalLookFor({ id: 'win32' }).fontFamily).toMatch(/^"Cascadia Mono",/)
  })
})
