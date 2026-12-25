/**
 * Die Eingabe jedes Anbieters an aufgenommenen Bildschirmen (sessions/94): xterm.js zeichnet die Aufnahme, gelesen wird
 * das Bild wie in der App. Neue Aufnahmen: `docs/howto/eingabe-eines-anbieters.md`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Terminal } from '@xterm/xterm'
import { describe, expect, it } from 'vitest'
import { screenOf } from '@src/renderer/src/terminal/terminal-screen'
import { promptPatterns } from '@src/shared/rename/prompt-patterns'
import { promptReaderOf } from '@src/shared/rename/prompt-screen'
import wake from '@fixtures/screen-settle/wake-2.1.341.json'

const folder = join(__dirname, '../../../../../fixtures/prompt-screen')

interface Recording {
  cols: number
  rows: number
  chunks: string[]
  text?: string
  name?: string
}

function recorded(provider: string, state: 'leer' | 'text' | 'lauf'): Recording {
  const file = join(folder, provider, `${state}.json`)
  if (!existsSync(file)) throw new Error(`Aufnahme fehlt: fixtures/prompt-screen/${provider}/${state}.json`)
  return JSON.parse(readFileSync(file, 'utf8')) as Recording
}

async function shown({ cols, rows, chunks }: Recording) {
  const terminal = new Terminal({ cols, rows })
  for (const data of chunks) await new Promise<void>((done) => terminal.write(data, done))
  const screen = screenOf(terminal)
  terminal.dispose()
  return screen
}

it('Claude Code: erkennt die leere Eingabe der geweckten Session in der Aufnahme von claude attach', async () => {
  const chunks = wake.steps[0]!.chunks.map(({ data }) => data)
  const screen = await shown({ cols: 120, rows: 30, chunks })
  const reader = promptReaderOf('claude')!
  expect(reader.showsEmptyPrompt(screen, 'Aufnahme-Wecken')).toBe(true)
  expect(reader.showsEmptyPrompt(screen, 'Andere')).toBe(false)
})

it('jeder andere Anbieter mit Muster hat seine drei Aufnahmen, und das Muster erkennt sie', async () => {
  // Claude Code: Aufnahme oben, seine übrigen Bildschirme in `prompt-screen.test.ts`.
  for (const provider of Object.keys(promptPatterns).filter((id) => id !== 'claude')) {
    const reader = promptReaderOf(provider)!
    const empty = recorded(provider, 'leer')
    expect(reader.showsEmptyPrompt(await shown(empty), empty.name), `${provider}: leer`).toBe(true)
    const typed = recorded(provider, 'text')
    const withText = await shown(typed)
    expect(reader.showsEmptyInput(withText), `${provider}: text`).toBe(false)
    expect(reader.holdsCommand(withText, typed.text ?? '', typed.name), `${provider}: text`).toBe(true)
    // Ob der Zug läuft, sagt die Liste des Anbieters, nicht das Bild.
    expect(reader.showsEmptyInput(await shown(recorded(provider, 'lauf'))), `${provider}: lauf`).toBe(true)
  }
})

describe('Anbieter ohne Aufnahmen', () => {
  it.each(['codex', 'gemini'])('%s hat kein Muster, solange seine Aufnahmen fehlen', (provider) => {
    expect(existsSync(join(folder, provider))).toBe(Object.hasOwn(promptPatterns, provider))
  })
})
