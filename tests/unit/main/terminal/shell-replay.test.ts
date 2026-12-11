import { describe, expect, it } from 'vitest'
import { SHELL_REPLAY, shellReplay } from '@src/main/terminal/shell-replay'

const numbered = (from: number, to: number): string =>
  Array.from({ length: to - from + 1 }, (_, index) => `zeile ${from + index}\n`).join('')

describe('Puffer einer Shell fürs Neuladen (terminal/48)', () => {
  it('gibt die Ausgabe unverändert zurück, solange sie passt', () => {
    const replay = shellReplay(24)
    replay.push('PS> ')
    replay.push('npm run dev\r\n')
    replay.push('')

    expect(replay.text()).toBe('PS> npm run dev\r\n')
  })

  it('hält den letzten Bildschirm plus 1000 Zeilen und schneidet an einem Zeilenanfang', () => {
    const replay = shellReplay(24)
    for (let line = 1; line <= 2000; line++) replay.push(`zeile ${line}\n`)

    expect(replay.text()).toBe(numbered(2000 - SHELL_REPLAY.scrollbackLines - 24 + 1, 2000))
  })

  it('hält mit einem größeren Bildschirm mehr Zeilen, mit einem kleineren weniger', () => {
    const replay = shellReplay(10, { maxChars: 1_000_000, scrollbackLines: 5 })
    replay.push(numbered(1, 30))
    expect(replay.text()).toBe(numbered(16, 30))

    replay.resize(2)
    expect(replay.text()).toBe(numbered(24, 30))
  })

  it('bleibt unter der Grenze der Zeichen, auch bei einem großen Stück, und beginnt dann am Anfang einer Zeile', () => {
    const replay = shellReplay(24, { maxChars: 100, scrollbackLines: 1000 })
    replay.push(`${'a'.repeat(70)}\n${'b'.repeat(70)}\n`)

    expect(replay.text()).toBe(`${'b'.repeat(70)}\n`)
  })

  it('schneidet eine Zeile ohne Ende in der Mitte, statt alles zu verlieren', () => {
    const replay = shellReplay(24, { maxChars: 100, scrollbackLines: 1000 })
    replay.push('x'.repeat(250))

    expect(replay.text()).toBe('x'.repeat(100))
  })

  it('bleibt bei Ausgabe ohne Ende (yes) in der Grenze', () => {
    const replay = shellReplay(24)
    for (let round = 0; round < 3000; round++) replay.push('y\n'.repeat(500))

    const text = replay.text()
    expect(text.length).toBeLessThanOrEqual(SHELL_REPLAY.maxChars)
    expect(text.split('\n').length - 1).toBe(SHELL_REPLAY.scrollbackLines + 24)
  })

  it('setzt den letzten Titel vorn, auch wenn er aus dem Puffer fiel (für terminal/47)', () => {
    const replay = shellReplay(2, { maxChars: 1_000_000, scrollbackLines: 1 })
    replay.push('\x1b]0;erster\x07eins\n')
    replay.push('\x1b]2;npm run dev\x1b\\zwei\n')
    replay.push('drei\nvier\nfünf\n')

    expect(replay.text()).toBe('\x1b]0;npm run dev\x07drei\nvier\nfünf\n')
    // Roh, für die neue Seite vor dem Puffer (Entscheidung 19).
    expect(replay.title()).toBe('npm run dev')
  })

  it('ohne Titel steht vorn nichts', () => {
    const replay = shellReplay(24)
    replay.push('a\n')

    expect(replay.text()).toBe('a\n')
    expect(replay.title()).toBeUndefined()
  })
  it('ohne Abfragen an das Terminal: Das frische xterm.js beantwortete sie sonst in die Shell', () => {
    const replay = shellReplay(24)
    replay.push('vor\x1b[c\x1b[6n')
    replay.push('\x1b]11;?\x07nach\x1b[31mrot\n')

    expect(replay.text()).toBe('vornach\x1b[31mrot\n')
  })
})
