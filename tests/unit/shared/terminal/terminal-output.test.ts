import { describe, expect, it } from 'vitest'
import {
  EAGER_SENDS,
  HELD_LIMIT,
  outputBatcher,
  SMALL_OUTPUT_CHARS,
  startFilter,
  steadyCursor,
  type BatchTimers
} from '@src/shared/terminal/terminal-output'

/** Zeitgeber von Hand: `advance` lässt die Zeit laufen. */
function manualTimers() {
  let now = 0
  let next = 0
  const due = new Map<number, { at: number; run: () => void }>()
  const timers: BatchTimers = {
    set(run, milliseconds) {
      const handle = ++next
      due.set(handle, { at: now + milliseconds, run })
      return handle
    },
    clear: (handle) => void due.delete(handle as number)
  }
  function advance(milliseconds: number): void {
    const until = now + milliseconds
    for (;;) {
      const [handle, timer] = [...due].sort(([, a], [, b]) => a.at - b.at)[0] ?? []
      if (handle === undefined || !timer || timer.at > until) break
      due.delete(handle)
      now = timer.at
      timer.run()
    }
    now = until
  }
  return { timers, advance, pending: () => due.size }
}

type Step = { push: string } | { advance: number } | { end: true }

const HIGH = '\ud83d'
const LOW = '\ude00'
/** Mehr, als sofort geht: Das wartet auf den Takt. */
const BULK = 'x'.repeat(SMALL_OUTPUT_CHARS + 1)
const BULK2 = 'y'.repeat(SMALL_OUTPUT_CHARS + 1)

/** Führt die Schritte gegen einen Bündler aus; Takt `milliseconds`. */
function run(steps: Step[], milliseconds = 5) {
  const clock = manualTimers()
  const out: string[] = []
  const batcher = outputBatcher((data) => out.push(data), milliseconds, clock.timers)
  for (const step of steps) {
    if ('push' in step) batcher.push(step.push)
    else if ('advance' in step) clock.advance(step.advance)
    else batcher.end()
  }
  return { out, clock }
}

describe('Bündeln der Terminal-Ausgabe', () => {
  it.each<{ name: string; steps: Step[]; sent: string[] }>([
    {
      name: 'erster Block nach einer Pause sofort',
      steps: [{ push: 'a' }],
      sent: ['a']
    },
    {
      name: 'viel Ausgabe danach, nach 5 ms als ein Bündel, in der Reihenfolge',
      steps: [{ push: 'a' }, { push: BULK }, { advance: 4 }, { push: 'c' }, { advance: 1 }],
      sent: ['a', `${BULK}c`]
    },
    {
      name: 'solange viel Ausgabe kommt, alle 5 ms ein Bündel',
      steps: [{ push: 'a' }, { push: BULK }, { advance: 5 }, { push: BULK2 }, { advance: 5 }, { push: BULK }],
      sent: ['a', BULK, BULK2]
    },
    {
      name: 'nach einer Pause wieder sofort',
      steps: [{ push: 'a' }, { advance: 5 }, { advance: 5 }, { push: 'b' }],
      sent: ['a', 'b']
    },
    {
      name: 'der letzte Block geht vor dem Ende, ohne zu warten',
      steps: [{ push: 'a' }, { push: BULK }, { push: 'Tschüss' }, { end: true }, { advance: 10 }],
      sent: ['a', `${BULK}Tschüss`]
    },
    {
      name: 'eine Zeichenhälfte am Ende des Bündels wartet auf das nächste Stück',
      steps: [{ push: 'a' }, { push: `${BULK}${HIGH}` }, { advance: 5 }, { push: `${LOW}c` }, { advance: 5 }],
      sent: ['a', BULK, `${HIGH}${LOW}c`]
    },
    {
      name: 'auch im ersten Stück: die Hälfte geht mit dem nächsten',
      steps: [{ push: `x${HIGH}` }, { push: LOW }],
      sent: ['x', `${HIGH}${LOW}`]
    },
    {
      name: 'eine wartende Hälfte allein stellt keinen Timer; das nächste Stück geht sofort mit ihr',
      steps: [{ push: HIGH }, { advance: 5 }, { advance: 50 }, { push: LOW }],
      sent: [`${HIGH}${LOW}`]
    },
    {
      name: 'am Ende geht auch eine Zeichenhälfte',
      steps: [{ push: `a${HIGH}` }, { end: true }],
      sent: ['a', HIGH]
    }
  ])('$name', ({ steps, sent }) => {
    expect(run(steps).out).toEqual(sent)
  })

  it('nach dem Ende wartet kein Timer mehr', () => {
    const clock = manualTimers()
    const batcher = outputBatcher(() => {}, 5, clock.timers)
    batcher.push('a')
    batcher.push('b')
    batcher.end()
    expect(clock.pending()).toBe(0)
  })
})

/** Das Echo eines Tastendrucks in PowerShell (PSReadLine), wie gemessen: sieben Stücke in rund 5 ms, das Zeichen im dritten. */
const ECHO = ['\x1b[?25l', '\x1b[93m', 'q', '\x1b[0m', '\x1b[1;5H', '\x1b[?12l', '\x1b[?25h']

describe('Kleine Ausgabe geht sofort (terminal/62)', () => {
  /**
   * Das Echo, wie es ans Fenster geht: Die Steuerfolgen vor dem Zeichen warten auf
   * es. So ist das Zeichen in der ersten Sendung nach der Taste; nur die verarbeitet
   * xterm.js sofort, jede weitere erst nach einem `setTimeout`.
   */
  const SENT_ECHO = [ECHO.slice(0, 3).join(''), ...ECHO.slice(3)]

  it('das Echo eines Tastendrucks wartet nicht auf den Takt, auch bei 16 ms wie unter Windows', () => {
    const { out } = run(
      ECHO.map((push) => ({ push })),
      16
    )
    expect(out).toEqual(SENT_ECHO)
  })

  it('auch der nächste Tastendruck 30 ms später geht sofort', () => {
    const keystroke: Step[] = ECHO.map((push) => ({ push }))
    const { out } = run([...keystroke, { advance: 30 }, ...keystroke], 16)
    expect(out).toEqual([...SENT_ECHO, ...SENT_ECHO])
  })

  it('Verbergen der Schreibmarke und Farben allein warten auf den Text, längstens bis zum Takt', () => {
    const { out, clock } = run([{ push: '\x1b[?25l' }, { push: '\x1b[0;93m' }], 16)
    expect(out).toEqual([])
    clock.advance(16)
    expect(out).toEqual(['\x1b[?25l\x1b[0;93m'])
  })

  it.each<{ name: string; chunks: string[]; sent: string[] }>([
    { name: 'Pfeil nach links', chunks: ['\x1b[D'], sent: ['\x1b[D'] },
    { name: 'Rückschritt', chunks: ['\b'], sent: ['\b'] },
    { name: 'Zeilenende', chunks: ['\r\n'], sent: ['\r\n'] },
    { name: 'Titel', chunks: ['\x1b]0;Titel\x07'], sent: ['\x1b]0;Titel\x07'] },
    {
      name: 'Schreibmarke bewegen, verborgen',
      chunks: ['\x1b[?25l', '\x1b[1;5H', '\x1b[?25h'],
      sent: ['\x1b[?25l\x1b[1;5H', '\x1b[?25h']
    }
  ])('ohne Text, der nichts zeigt, geht sofort: $name', ({ chunks, sent }) => {
    expect(
      run(
        chunks.map((push) => ({ push })),
        16
      ).out
    ).toEqual(sent)
  })

  it('ein kleines Stück überholt keine wartende Ausgabe', () => {
    expect(run([{ push: 'a' }, { push: BULK }, { push: 'b' }, { advance: 5 }]).out).toEqual(['a', `${BULK}b`])
  })

  it('viele kleine Stücke ohne Pause: nach EAGER_SENDS sofortigen Sendungen wieder gebündelt', () => {
    const steps: Step[] = Array.from({ length: 100 }, (_, index) => ({ push: `${index},` }))
    const { out, clock } = run(steps)
    expect(out).toHaveLength(1 + EAGER_SENDS)
    clock.advance(5)
    expect(out).toHaveLength(2 + EAGER_SENDS)
    expect(out.join('')).toBe(steps.map((step) => ('push' in step ? step.push : '')).join(''))
  })

  it('ein steter Strom kleiner Stücke bleibt gebündelt, solange er nicht pausiert', () => {
    const steps: Step[] = []
    for (let index = 0; index < 1000; index++) steps.push({ push: 'y'.repeat(99) + '\n' }, { advance: 1 })
    const { out } = run(steps)
    // Ohne sofortige Sendungen: eine je Takt, 200 bei 1000 ms; dazu höchstens EAGER_SENDS.
    expect(out.length).toBeLessThanOrEqual(201 + EAGER_SENDS)
  })

  it('nach einem ruhigen Takt sind wieder alle sofortigen Sendungen frei', () => {
    const steps: Step[] = Array.from({ length: 40 }, () => ({ push: 'z' }))
    const { out } = run([...steps, { advance: 5 }, { advance: 5 }, { advance: 5 }, ...steps, { advance: 5 }])
    expect(out).toHaveLength(2 * (2 + EAGER_SENDS))
  })

  it('eine Zeichenhälfte zählt nicht als Sendung und bleibt ganz', () => {
    expect(run([{ push: 'a' }, { push: HIGH }, { push: LOW }]).out).toEqual(['a', `${HIGH}${LOW}`])
  })
})

describe('Filter vor der Startmarke', () => {
  it.each<{ name: string; chunks: string[]; release?: boolean; forwarded: string[] }>([
    {
      name: 'verwirft alles bis zur Marke, auch über Stücke hinweg',
      chunks: ['Login-Text', 'MA', 'RKE', 'Hallo'],
      forwarded: ['Hallo']
    },
    {
      name: 'reicht den Rest nach der Marke im selben Stück weiter',
      chunks: ['vorherMARKEnachher', 'weiter'],
      forwarded: ['nachher', 'weiter']
    },
    {
      name: 'ohne Marke: nichts, bis release alles zeigt',
      chunks: ['Fehler der Shell'],
      release: true,
      forwarded: ['Fehler der Shell']
    },
    { name: 'release nach der Marke zeigt nichts doppelt', chunks: ['MARKEda'], release: true, forwarded: ['da'] }
  ])('$name', ({ chunks, release, forwarded }) => {
    const out: string[] = []
    const filter = startFilter('MARKE', (data) => out.push(data))
    for (const chunk of chunks) filter.receive(chunk)
    if (release) filter.release()
    expect(out).toEqual(forwarded)
  })

  it('ohne Shell geht alles durch', () => {
    const out: string[] = []
    const filter = startFilter(null, (data) => out.push(data))
    filter.receive('a')
    filter.release()
    expect(out).toEqual(['a'])
  })

  it('hält vor der Marke höchstens HELD_LIMIT zurück, das Ende davon', () => {
    const out: string[] = []
    const filter = startFilter('MARKE', (data) => out.push(data))
    for (let index = 0; index < 100; index++) filter.receive('x'.repeat(HELD_LIMIT / 10))
    filter.receive('Rückfrage der Shell')
    filter.release()
    expect(out).toHaveLength(1)
    expect(out[0]).toHaveLength(HELD_LIMIT)
    expect(out[0]?.endsWith('Rückfrage der Shell')).toBe(true)
  })

  it('schneidet beim Kürzen kein Zeichen entzwei und findet eine Marke über die Grenze hinweg', () => {
    const out: string[] = []
    const filter = startFilter('MARKE', (data) => out.push(data))
    // Das Ende liegt eine Einheit versetzt: Die Grenze fiele mitten in das erste Zeichen.
    filter.receive(`a${'🦀'.repeat(HELD_LIMIT / 2)}z`)
    filter.release()
    expect(out).toEqual([`${'🦀'.repeat(HELD_LIMIT / 2 - 1)}z`])
    const marked: string[] = []
    const again = startFilter('MARKE', (data) => marked.push(data))
    again.receive(`${'x'.repeat(HELD_LIMIT * 2)}MA`)
    again.receive('RKEda')
    expect(marked).toEqual(['da'])
  })
})

const HIDE = '\x1b[?25l'
const SHOW = '\x1b[?25h'
/** Ein Bild von Claude Code wie gemessen (Ticket terminal/26), gekürzt. */
const FRAME = `${HIDE}\x1b[H\x1b[K> hallo\x1b[K\x1b[34;12H`

describe('Ruhige Schreibmarke', () => {
  it.each<{ name: string; steps: Step[]; sent: string[] }>([
    {
      name: 'Claude Code: Verbergen mit dem Bild, Zeigen 100 ms später; die Marke bleibt sichtbar',
      steps: [{ push: FRAME }, { push: '\x1b[m' }, { advance: 100 }, { push: SHOW }, { advance: 500 }],
      sent: [FRAME.replace(HIDE, ''), '\x1b[m']
    },
    {
      name: 'bleibt sie länger verborgen, kommt das Verbergen nach 150 ms an',
      steps: [
        { push: `${HIDE}Denke nach` },
        { advance: 149 },
        { push: '.' },
        { advance: 1 },
        { advance: 500 },
        { push: SHOW }
      ],
      sent: ['Denke nach', '.', HIDE, SHOW]
    },
    {
      name: 'Verbergen und Zeigen im selben Stück fallen weg',
      steps: [{ push: `${HIDE}abc${SHOW}d` }, { advance: 500 }],
      sent: ['abcd']
    },
    {
      name: 'ein zweites Verbergen, solange eins wartet, verlängert nicht',
      steps: [{ push: HIDE }, { advance: 100 }, { push: HIDE }, { advance: 50 }],
      sent: [HIDE]
    },
    {
      name: 'ist sie schon verborgen, geht ein weiteres Verbergen gleich durch',
      steps: [{ push: HIDE }, { advance: 150 }, { push: `${HIDE}x` }],
      sent: [HIDE, `${HIDE}x`]
    },
    {
      name: 'andere Folgen mit 25 bleiben, wie sie sind',
      steps: [{ push: '\x1b[?25;1049l\x1b[25l' }, { advance: 500 }],
      sent: ['\x1b[?25;1049l\x1b[25l']
    },
    {
      name: 'am Ende geht ein wartendes Verbergen noch',
      steps: [{ push: `${HIDE}Tschüss` }, { end: true }, { advance: 500 }],
      sent: ['Tschüss', HIDE]
    }
  ])('$name', ({ steps, sent }) => {
    const clock = manualTimers()
    const out: string[] = []
    const cursor = steadyCursor((data) => out.push(data), clock.timers)
    for (const step of steps) {
      if ('push' in step) cursor.push(step.push)
      else if ('advance' in step) clock.advance(step.advance)
      else cursor.end()
    }
    expect(out).toEqual(sent)
  })

  it.each([
    ['Farbe', '\x1b[0;93m'],
    ['OSC mit BEL', '\x1b]0;Titel\x07'],
    ['OSC mit ST', '\x1b]2;Titel\x1b\\'],
    ['Abbruch mit CAN', '\x1b[0;\x18'],
    ['ignorierte CSI-Parameter', '\x1b[?25;?éq'],
    ['unbekannte Steuerzeichenfolge', '\x1b_unbekannt\x1b\\'],
    ['Unicode-Zeichen', HIGH + LOW]
  ])('fügt das Verbergen zwischen zwei Teilen nicht ein: %s', (_name, text) => {
    for (let split = 1; split < text.length; split++) {
      const clock = manualTimers()
      const out: string[] = []
      const cursor = steadyCursor((data) => out.push(data), clock.timers)
      cursor.push(HIDE)
      cursor.push(text.slice(0, split))
      clock.advance(150)
      cursor.push(text.slice(split))
      expect(out.join(''), `Teilung bei ${split}`).toBe(text + HIDE)
      expect(clock.pending()).toBe(0)
    }
  })

  it('erkennt Verbergen und Zeigen auch an jeder Stückgrenze', () => {
    for (let split = 1; split < HIDE.length; split++) {
      const clock = manualTimers()
      const out: string[] = []
      const cursor = steadyCursor((data) => out.push(data), clock.timers)
      cursor.push(HIDE.slice(0, split))
      cursor.push(HIDE.slice(split) + 'Fertig')
      clock.advance(100)
      cursor.push(SHOW.slice(0, split))
      cursor.push(SHOW.slice(split))
      clock.advance(50)
      expect(out).toEqual(['Fertig'])
      expect(clock.pending()).toBe(0)
    }
  })

  it('ersetzt keine Cursorfolge, die eine unvollständige OSC-Zeichenkette abbricht', () => {
    const clock = manualTimers()
    const out: string[] = []
    const cursor = steadyCursor((data) => out.push(data), clock.timers)
    const osc = `\x1b]0;Titel${HIDE}\x07`
    cursor.push(osc)
    clock.advance(150)
    expect(out.join('')).toBe(osc)
  })

  it.each([SHOW, '\x9b?25h'])('verwirft ein altes Verbergen nach einem durchgereichten Zeigen %j', (show) => {
    const clock = manualTimers()
    const out: string[] = []
    const cursor = steadyCursor((data) => out.push(data), clock.timers)
    cursor.push(HIDE)
    cursor.push('\x1b[0;')
    clock.advance(150)
    cursor.push(show[0]!)
    cursor.push(show.slice(1))
    expect(out.join('')).toBe('\x1b[0;' + show)
    expect(clock.pending()).toBe(0)
  })

  it('gibt eine am Ende unvollständige Steuerfolge unverändert aus und räumt den Timer auf', () => {
    const clock = manualTimers()
    const out: string[] = []
    const cursor = steadyCursor((data) => out.push(data), clock.timers)
    cursor.push(HIDE)
    cursor.push('\x1b[')
    cursor.end()
    clock.advance(150)
    expect(out.join('')).toBe('\x1b[')
    expect(clock.pending()).toBe(0)
  })

  it('nach dem Ende wartet kein Timer mehr', () => {
    const clock = manualTimers()
    const cursor = steadyCursor(() => {}, clock.timers)
    cursor.push(HIDE)
    cursor.end()
    expect(clock.pending()).toBe(0)
  })
})
