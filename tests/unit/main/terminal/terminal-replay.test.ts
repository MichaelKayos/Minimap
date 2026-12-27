import { describe, expect, it } from 'vitest'
import { TERMINAL_REPLAY, terminalReplay } from '@src/main/terminal/terminal-replay'

const numbered = (from: number, to: number): string =>
  Array.from({ length: to - from + 1 }, (_, index) => `zeile ${from + index}\n`).join('')

describe('Puffer einer Shell fürs Neuladen (terminal/48)', () => {
  it('gibt die Ausgabe unverändert zurück, solange sie passt', () => {
    const replay = terminalReplay(24)
    replay.push('PS> ')
    replay.push('npm run dev\r\n')
    replay.push('')

    expect(replay.text()).toBe('PS> npm run dev\r\n')
  })

  it('hält den letzten Bildschirm plus 1000 Zeilen und schneidet an einem Zeilenanfang', () => {
    const replay = terminalReplay(24)
    for (let line = 1; line <= 2000; line++) replay.push(`zeile ${line}\n`)

    expect(replay.text()).toBe(numbered(2000 - TERMINAL_REPLAY.scrollbackLines - 24 + 1, 2000))
  })

  it('hält mit einem größeren Bildschirm mehr Zeilen, mit einem kleineren weniger', () => {
    const replay = terminalReplay(10, { maxChars: 1_000_000, scrollbackLines: 5 })
    replay.push(numbered(1, 30))
    expect(replay.text()).toBe(numbered(16, 30))

    replay.resize(2)
    expect(replay.text()).toBe(numbered(24, 30))
  })

  it('bleibt unter der Grenze der Zeichen, auch bei einem großen Stück, und beginnt dann am Anfang einer Zeile', () => {
    const replay = terminalReplay(24, { maxChars: 100, scrollbackLines: 1000 })
    replay.push(`${'a'.repeat(70)}\n${'b'.repeat(70)}\n`)

    expect(replay.text()).toBe(`${'b'.repeat(70)}\n`)
  })

  it('schneidet eine Zeile ohne Ende in der Mitte, statt alles zu verlieren', () => {
    const replay = terminalReplay(24, { maxChars: 100, scrollbackLines: 1000 })
    replay.push('x'.repeat(250))

    expect(replay.text()).toBe('x'.repeat(100))
  })

  it('bleibt bei Ausgabe ohne Ende (yes) in der Grenze', () => {
    const replay = terminalReplay(24)
    for (let round = 0; round < 3000; round++) replay.push('y\n'.repeat(500))

    const text = replay.text()
    expect(text.length).toBeLessThanOrEqual(TERMINAL_REPLAY.maxChars)
    expect(text.split('\n').length - 1).toBe(TERMINAL_REPLAY.scrollbackLines + 24)
  })

  it('setzt den letzten Titel vorn, auch wenn er aus dem Puffer fiel (für terminal/47)', () => {
    const replay = terminalReplay(2, { maxChars: 1_000_000, scrollbackLines: 1 })
    replay.push('\x1b]0;erster\x07eins\n')
    replay.push('\x1b]2;npm run dev\x1b\\zwei\n')
    replay.push('drei\nvier\nfünf\n')

    expect(replay.text()).toBe('\x1b]0;npm run dev\x07drei\nvier\nfünf\n')
    // Roh, für die neue Seite vor dem Puffer (Entscheidung 19).
    expect(replay.title()).toBe('npm run dev')
  })

  it.each(['\x1b]0;neuer Titel\x07', '\x1b]2;neuer Titel\x1b\\'])(
    'behält den neuesten Titel über jede Stückgrenze und nach dem Kürzen',
    (osc) => {
      for (let split = 1; split < osc.length; split++) {
        const replay = terminalReplay(2, { maxChars: 100, scrollbackLines: 0 })
        replay.push('\x1b]0;alter Titel\x07alt\n')
        replay.push(osc.slice(0, split))
        expect(replay.title(), `Teilung bei ${split}`).toBe('alter Titel')
        replay.push(osc.slice(split))
        replay.push('eins\nzwei\ndrei\n')
        expect(replay.title(), `Teilung bei ${split}`).toBe('neuer Titel')
        expect(replay.text()).toBe('\x1b]0;neuer Titel\x07zwei\ndrei\n')
      }
    }
  )

  it('ignoriert einen abgebrochenen und einen übergroßen Titel und erkennt den nächsten vollständigen', () => {
    const replay = terminalReplay(24)
    replay.push('\x1b]0;erster\x07\x1b]2;abgebrochen')
    replay.push('\x18\x1b]2;')
    replay.push('x'.repeat(10_000) + '\x07')
    expect(replay.title()).toBe('erster')
    replay.push('\x1b]2;zuletzt\x07')
    expect(replay.title()).toBe('zuletzt')
  })

  it('behält beim Kürzen einer langen Zeile keine einzelne Hälfte eines geteilten Zeichens', () => {
    const replay = terminalReplay(24, { maxChars: 6, scrollbackLines: 1000 })
    replay.push('x'.repeat(250) + '\ud83d')
    replay.push('\ude00kurz!')
    expect(replay.text()).toBe('kurz!')
  })

  it('schneidet hinter statt mitten in der geteilten CSI-Farbfolge ab', () => {
    const replay = terminalReplay(24, { maxChars: 6, scrollbackLines: 1000 })
    replay.push('x'.repeat(250) + '\x1b[3')
    replay.push('1mrot')
    expect(replay.text()).toBe('rot')
  })

  it('verwirft nach dem Abschneiden auch den späteren Rest einer langen offenen Steuerfolge', () => {
    const replay = terminalReplay(24, { maxChars: 5, scrollbackLines: 1000 })
    replay.push('\x1b]8;' + 'x'.repeat(250))
    expect(replay.text()).toBe('')
    replay.push('y')
    expect(replay.text()).toBe('')
    replay.push('\x1b')
    expect(replay.text()).toBe('')
    replay.push('\\rest')
    expect(replay.text()).toBe('rest')
  })

  it('ohne Titel steht vorn nichts', () => {
    const replay = terminalReplay(24)
    replay.push('a\n')

    expect(replay.text()).toBe('a\n')
    expect(replay.title()).toBeUndefined()
  })
  it('ohne Abfragen an das Terminal: Das frische xterm.js beantwortete sie sonst in die Shell', () => {
    const replay = terminalReplay(24)
    replay.push('vor\x1b[c\x1b[6n')
    replay.push('\x1b]11;?\x07nach\x1b[31mrot\n')

    expect(replay.text()).toBe('vornach\x1b[31mrot\n')
  })
})
