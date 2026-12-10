// Die Bildschirme stammen aus `claude attach` (2.1.326), gekürzt auf unten.
import { describe, expect, it } from 'vitest'
import type { ScreenRow, TerminalScreen } from '@src/shared/terminal'
import { holdsCommand, showsEmptyInput, showsEmptyPrompt } from '@src/shared/rename/prompt-screen'

/** `dim` ist eine Zeile, deren Teil ab `from` schwach gedruckt ist. */
const dim = (text: string, from = 0): ScreenRow => ({
  text,
  solid: text.slice(0, from).padEnd(text.length)
})

const row = (line: string | ScreenRow): ScreenRow => (typeof line === 'string' ? { text: line, solid: line } : line)

function screen(lines: (string | ScreenRow)[], cursorRow: number, cursorColumn = 2): TerminalScreen {
  return { rows: lines.map(row), cursorRow, cursorColumn }
}

const line = '─'.repeat(60)
const top = (label: string): string => `${'─'.repeat(40)} ${label} ─`
const footer = '  ⏵⏵ auto mode on (shift+tab to cycle)'

/** Ein Rahmen um die Eingabe, die Schreibmarke in ihrer ersten Zeile. */
const box = (above: string | ScreenRow, input: (string | ScreenRow)[]): TerminalScreen =>
  screen(['⏺ ok', '', above, ...input, line, footer], 3)

describe('showsEmptyPrompt', () => {
  it('erkennt die leere Eingabe der Session an ihrem Namen im Rahmen', () => {
    expect(showsEmptyPrompt(box(top('Login-Fehler'), ['❯\u00a0']), 'Login-Fehler')).toBe(true)
    expect(showsEmptyPrompt(box(top('Login-Fehler'), ['❯']), 'Login-Fehler')).toBe(true)
  })

  // Während eines Turns steht über dem Rahmen die Zeile mit dem Spinner.
  it('erkennt die leere Eingabe auch während eines Turns', () => {
    const working = screen(['⏺ ok', '✻ Working… (esc to interrupt)', '', top('A'), '❯\u00a0', line, footer], 4)
    expect(showsEmptyPrompt(working, 'A')).toBe(true)
  })

  it('hält einen schwach gedruckten Vorschlag nicht für Text', () => {
    const suggestion = box(line, [dim('❯ Try "create a util logging.py that…"', 2)])
    expect(showsEmptyPrompt(suggestion, undefined)).toBe(true)
  })

  it('lehnt einen angefangenen Text ab, auch mit der Schreibmarke davor', () => {
    expect(showsEmptyPrompt(box(top('A'), ['❯ mein entwurf']), 'A')).toBe(false)
  })

  it('lehnt eine zweite Zeile ab, auch unter einer leeren ersten', () => {
    expect(showsEmptyPrompt(box(top('A'), ['❯', '  zweite']), 'A')).toBe(false)
  })

  // Dort liefe der Text als Befehl in der Shell.
  it('lehnt den Shell-Modus ab', () => {
    expect(showsEmptyPrompt(box(top('A'), ['!']), 'A')).toBe(false)
  })

  // `claude agents --json` meldet die Session dort weiter als `idle`. Die
  // Eingabe legte eine neue Session an.
  it('lehnt die Agent-Ansicht ab', () => {
    const view = screen(
      ['  Completed', dim(line), '❯ describe a task for a new session', dim(line), '  enter to return'],
      2
    )
    expect(showsEmptyPrompt(view, undefined)).toBe(false)
    expect(showsEmptyPrompt(view, 'A')).toBe(false)
    // Auch wenn ihr Platzhalter einmal schwach gedruckt wäre.
    view.rows[2] = dim('❯ describe a task for a new session', 2)
    expect(showsEmptyPrompt(view, undefined)).toBe(false)
  })

  it('lehnt eine Auswahl wie bei /model ab', () => {
    const menu = screen(['  Select model', '     4.  Fable 5.2', '   ❯ 5.  Haiku 5.5 ✔', ''], 2, 3)
    expect(showsEmptyPrompt(menu, 'A')).toBe(false)
  })

  // Aus der Agent-Ansicht lässt sich im selben Terminal eine andere Session öffnen.
  it('lehnt die Eingabe einer anderen Session ab', () => {
    expect(showsEmptyPrompt(box(top('Andere'), ['❯']), 'Login-Fehler')).toBe(false)
    expect(showsEmptyPrompt(box(top('Login-Fehler 2'), ['❯']), 'Login-Fehler')).toBe(false)
    expect(showsEmptyPrompt(box(top('Andere'), ['❯']), undefined)).toBe(false)
    expect(showsEmptyPrompt(box(line, ['❯']), 'Login-Fehler')).toBe(false)
  })

  it('erkennt einen langen Namen, den der Rahmen abschneidet', () => {
    const long = 'lang aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd'
    const cut = box(` ${top('lang aaaaaaaaaa bbbb…')}`.trim(), ['❯'])
    expect(showsEmptyPrompt(cut, long)).toBe(true)
    expect(showsEmptyPrompt(cut, 'anders')).toBe(false)
    // Auch ohne eine Linie davor.
    expect(showsEmptyPrompt(box(' lang aaaaaaaaaa bbbb… ─', ['❯']), long)).toBe(true)
  })

  // xterm misst manche Emojis schmaler als claude. Hinter dem Namen bleibt dann
  // je Emoji höchstens ein altes Zeichen stehen.
  it('lässt bei Emojis nur so viele Reste zu, wie es Emojis sind', () => {
    const name = 'Über 👨 👩 👧 日本語 ä'
    expect(showsEmptyPrompt(box(top(`${name}Pla`), ['❯']), name)).toBe(true)
    expect(showsEmptyPrompt(box(top(`${name}Plan`), ['❯']), name)).toBe(false)
    expect(showsEmptyPrompt(box(top('Über'), ['❯']), name)).toBe(false)
  })

  it.each([
    ['🚀 Deploy', 'Völlig andere Session'],
    ['🚀 Deploy', 'Deploy morgen'],
    ['Fix 🐛', 'Fix login'],
    ['🚀', 'Andere'],
    ['Marke © 2026', 'Marke © 2027']
  ])('hält „%s“ nicht für „%s“', (name, other) => {
    expect(showsEmptyPrompt(box(top(other), ['❯']), name)).toBe(false)
  })

  it('erkennt einen Namen, der mit einem Emoji beginnt', () => {
    expect(showsEmptyPrompt(box(top('🚀 Deploy'), ['❯']), '🚀 Deploy')).toBe(true)
    expect(showsEmptyPrompt(box(top('🚀'), ['❯']), '🚀')).toBe(true)
  })
})

describe('showsEmptyInput', () => {
  // So sah die Linie in der App aus, nachdem claude nach einem Emoji nur die
  // geänderten Zellen neu gezeichnet hatte.
  it('braucht keinen lesbaren Namen in der Linie darüber', () => {
    expect(showsEmptyInput(box(`${'─'.repeat(40)}DFix 🐛 ─`, ['❯']))).toBe(true)
    expect(showsEmptyInput(box(top('nach den Emojis─'), ['❯']))).toBe(true)
  })

  it('verlangt trotzdem eine leere Eingabe zwischen zwei Linien', () => {
    expect(showsEmptyInput(box(top('A'), ['❯ /rename Neu']))).toBe(false)
    expect(showsEmptyInput(box('⏺ ok', ['❯']))).toBe(false)
  })
})

describe('holdsCommand', () => {
  it('erkennt den getippten Befehl', () => {
    const typed = box(top('A'), ['❯ /rename Frage an @Pla'])
    expect(holdsCommand(typed, '/rename Frage an @Pla', 'A')).toBe(true)
  })

  it('erkennt ihn über mehrere Zeilen', () => {
    const typed = screen([top('A'), '❯ /rename lang aaaaaaaaaa', '  bbbbbbbbbb cccc', '  END', line, footer], 3, 5)
    expect(holdsCommand(typed, '/rename lang aaaaaaaaaa bbbbbbbbbb cccc END', 'A')).toBe(true)
  })

  it('lehnt ab, wenn noch etwas anderes in der Eingabe steht', () => {
    const command = '/rename Neu'
    expect(holdsCommand(box(top('A'), ['❯ entwurf/rename Neu']), command, 'A')).toBe(false)
    expect(holdsCommand(box(top('A'), ['❯ /rename Neu und mehr']), command, 'A')).toBe(false)
    expect(holdsCommand(box(top('A'), ['❯ /rename Ne']), command, 'A')).toBe(false)
    expect(holdsCommand(box(top('A'), ['! /rename Neu']), command, 'A')).toBe(false)
    expect(holdsCommand(box(top('B'), ['❯ /rename Neu']), command, 'A')).toBe(false)
  })

  it('verlangt auch bei einem Emoji den Befehl am Anfang', () => {
    const command = '/rename Fest 🎉 heute'
    expect(holdsCommand(box(top('A'), ['❯ /rename Fest 🎉heute e']), command, 'A')).toBe(true)
    expect(holdsCommand(box(top('A'), ['❯ x/rename Fest 🎉 heute']), command, 'A')).toBe(false)
    expect(holdsCommand(box(top('A'), ['❯ /rename Fest']), command, 'A')).toBe(false)
    const leading = '/rename 🚀 Deploy'
    expect(holdsCommand(box(top('A'), ['❯ /rename kaputt und mehr']), leading, 'A')).toBe(false)
  })
})
