import { afterEach, expect, it, vi } from 'vitest'
// Vor dem Ersetzen von `document`: Vue liest es beim Laden.
import 'vue'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

it('lädt die Schrift mit allen Stärken, damit Fett echt ist (T12)', async () => {
  const faces: unknown[][] = []
  const added: unknown[] = []
  vi.stubGlobal(
    'FontFace',
    class {
      constructor(...args: unknown[]) {
        faces.push(args)
      }
      load() {
        return Promise.resolve(this)
      }
    }
  )
  vi.stubGlobal('document', { fonts: { add: (face: unknown) => added.push(face) } })
  const { loadTerminalFont, terminalFontReady } =
    await import('../../../../../src/renderer/src/composables/use-terminal-font')
  expect(terminalFontReady.value).toBe(false)
  await loadTerminalFont({ family: 'Cascadia Mono', source: 'cascadia.woff2' })
  expect(faces).toEqual([['Cascadia Mono', 'url("cascadia.woff2")', { weight: '200 700' }]])
  expect(added).toHaveLength(1)
  expect(terminalFontReady.value).toBe(true)
})

it('ist ohne mitgelieferte Schrift gleich bereit (macOS)', async () => {
  const { loadTerminalFont, terminalFontReady } =
    await import('../../../../../src/renderer/src/composables/use-terminal-font')
  await loadTerminalFont(undefined)
  expect(terminalFontReady.value).toBe(true)
})

it('gilt auch nach einem Fehler beim Laden als bereit: dann zeichnet die Schriftfolge', async () => {
  vi.stubGlobal(
    'FontFace',
    class {
      load() {
        return Promise.reject(new Error('kaputt'))
      }
    }
  )
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { loadTerminalFont, terminalFontReady } =
    await import('../../../../../src/renderer/src/composables/use-terminal-font')
  await loadTerminalFont({ family: 'Cascadia Mono', source: 'x' })
  expect(terminalFontReady.value).toBe(true)
})
