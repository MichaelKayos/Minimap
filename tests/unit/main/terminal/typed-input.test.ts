// Ob der Nutzer in einer Session tippt oder dort ein Entwurf steht (agent-inbox/13): am Getippten, ohne es zu merken.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTypedInput, QUIET_MS } from '@src/main/terminal/typed-input'
import { sid } from '@tests/fakes/session-id'

const id = sid('s')

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function typed(...chunks: string[]) {
  const input = createTypedInput()
  for (const chunk of chunks) input.note(id, chunk)
  return input
}
const unread = async () => false
/** Steht nach der Ruhezeit noch ein Entwurf? */
const holdsDraft = (...chunks: string[]) => {
  const input = typed(...chunks)
  vi.advanceTimersByTime(QUIET_MS)
  return input.isTyping(id, unread)
}

describe('Tippt der Nutzer?', () => {
  it('kennt ohne Eingabe keinen Entwurf', () => {
    expect(createTypedInput().isTyping(id, unread)).toBe(false)
  })

  it.each([
    ['Text', ['Moment']],
    ['Umschalt+Enter', ['Moment\n']],
    ['Enter nach einem Gegenstrich', ['Moment\\', '\r']],
    ['Alt+Enter', ['Moment\x1b\r']],
    ['eingefügte Zeilen', ['\x1b[200~eins\rzwei\x1b[201~']],
    ['Einfügen in mehreren Stücken', ['\x1b[200~eins', '\rzwei', '\x1b[20', '1~']],
    ['ein früherer Auftrag aus dem Verlauf', ['\x1b[A']],
    ['Strg+U in einem Entwurf aus mehreren Zeilen', ['eins\nzwei\x15']],
    ['Strg+U mitten in der Zeile', ['eins\x1b[D\x15']],
    ['Text nach dem Senden', ['eins\r', 'zwei']]
  ])('%s: Entwurf bleibt stehen', (_name, chunks) => {
    expect(holdsDraft(...chunks)).toBe(true)
  })

  it.each([
    ['Enter', ['Moment\r']],
    ['Strg+C', ['eins\nzwei\x03']],
    ['Strg+U in einer Zeile', ['Moment\x15']],
    ['Enter nach dem Einfügen', ['\x1b[200~eins\rzwei\x1b[201~', '\r']]
  ])('%s: kein Entwurf mehr', (_name, chunks) => {
    expect(holdsDraft(...chunks)).toBe(false)
  })

  it('zählt Antworten des Terminals und die Maus nicht als Eingabe', () => {
    const input = typed(
      '\x1b[?1;2c',
      '\x1b[>0;276;0c',
      '\x1b[12;1R',
      '\x1b[I',
      '\x1b[O',
      '\x1b[<0;3;4M',
      '\x1b[<0;3;4m',
      '\x1b]11;rgb:0000/0000/0000\x1b\\',
      '\x1bP1$r0m\x1b\\'
    )
    expect(input.isTyping(id, unread)).toBe(false)
  })

  it('wartet nach jeder Eingabe kurz, auch nach dem Senden', () => {
    const input = typed('Moment\r')
    expect(input.isTyping(id, unread)).toBe(true)
    vi.advanceTimersByTime(QUIET_MS)
    expect(input.isTyping(id, unread)).toBe(false)
  })

  it('glaubt dem Bild des Terminals: Eine leere Eingabe ist kein Entwurf (etwa „1“ in einer Rückfrage)', async () => {
    const input = typed('1')
    vi.advanceTimersByTime(QUIET_MS)
    expect(input.isTyping(id, async () => true)).toBe(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(input.isTyping(id, unread)).toBe(false)
  })

  it('verwirft ein Bild, nach dessen Frage der Nutzer weitertippte', async () => {
    const input = typed('1')
    vi.advanceTimersByTime(QUIET_MS)
    let answer = (_empty: boolean) => undefined as void
    input.isTyping(id, () => new Promise((resolve) => (answer = resolve)))
    input.note(id, 'Moment')
    answer(true)
    await vi.advanceTimersByTimeAsync(QUIET_MS)
    expect(input.isTyping(id, unread)).toBe(true)
  })

  it('vergisst die Session, wenn sie beendet ist', () => {
    const input = typed('Moment')
    input.forget(id)
    expect(input.isTyping(id, unread)).toBe(false)
  })
})
