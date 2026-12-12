import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import coldStart from '../../../fixtures/screen-settle/cold-start-2.1.336.json'
import wake from '../../../fixtures/screen-settle/wake-2.1.341.json'
import { isPlaceholderLine, SETTLE_GIVE_UP_MS, settleDetector } from '../../../src/shared/screen-settle'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

/** So beginnt `claude attach` 2.1.336 unter Windows (aufgezeichnet). */
const ATTACHING = '\u001b[?1049h\u001b[2J\u001b[H\u001b[?1004h\u001b[?25l\r\n  \u001b[2mAttaching…\u001b[0m\r\n'
const FRAME = '\u001b[H\u001b[K\u001b[38;2;215;119;87m Claude Code\u001b[m'

describe('Das Bild steht', () => {
  it('nach 150 ms ohne neue Ausgabe', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive(FRAME)
    vi.advanceTimersByTime(100)
    screen.receive('\u001b[2J')
    vi.advanceTimersByTime(149)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('nach dem Ende einer synchronisierten Ausgabe und 50 ms Ruhe', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive('\u001b[?2026hBild')
    // Die Folge kann über zwei Stücke verteilt ankommen.
    screen.receive('\u001b[?20')
    screen.receive('26l')
    vi.advanceTimersByTime(49)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('spätestens 2 s nach dem ersten Bild, auch wenn weiter Ausgabe kommt', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    for (let elapsed = 0; elapsed < 1_900; elapsed += 100) {
      screen.receive('x')
      vi.advanceTimersByTime(100)
    }
    expect(settled).not.toHaveBeenCalled()
    screen.receive('x')
    vi.advanceTimersByTime(100)
    expect(settled).toHaveBeenCalledOnce()
    screen.receive('x')
    vi.advanceTimersByTime(2_000)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('wartet ohne Ausgabe und meldet nach dispose nichts mehr', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    vi.advanceTimersByTime(5_000)
    expect(settled).not.toHaveBeenCalled()
    screen.receive('x')
    screen.dispose()
    vi.advanceTimersByTime(5_000)
    expect(settled).not.toHaveBeenCalled()
  })
})

describe('Was noch kein Bild ist', () => {
  it('„Attaching…“ und Anfragen ans Terminal zählen nicht, die Ruhe zählt ab dem ersten Bild', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive('\u001b[1t')
    screen.receive('\u001b[c\u001b[?1004h\u001b[?9001h')
    vi.advanceTimersByTime(250)
    screen.receive(ATTACHING)
    screen.receive('\u001b]7501;?\u0007')
    vi.advanceTimersByTime(5_000)
    expect(settled).not.toHaveBeenCalled()
    screen.receive(FRAME)
    vi.advanceTimersByTime(149)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('die Stücke aus der App (claude attach 2.1.336, Windows) bis zum ersten Bild', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive('\u001b[1t')
    screen.receive('\u001b[c\u001b[?1004h\u001b[?9001h')
    vi.advanceTimersByTime(330)
    screen.receive(
      '\u001b[?1049h\u001b[2J\u001b[H\u001b[?1004h\u001b[?2004h\u001b[?2031h\u001b[?1000h\u001b[?1002h' +
        '\u001b[?1003h\u001b[?1006h\u001b[?25l\r\n  \u001b[2mAttaching…\u001b[0m\r\n'
    )
    vi.advanceTimersByTime(2)
    screen.receive('\u001b]7501;?\u0007')
    vi.advanceTimersByTime(3_000)
    expect(settled).not.toHaveBeenCalled()
    screen.receive(
      '\u001b[?25l\u001b[m\u001b[H\u001b[K\u001b[38;2;215;119;87m\r\n ▐\u001b[48;2;0;0;0m▛███▛█\u001b[m   \u001b[1mClaude Code'
    )
    vi.advanceTimersByTime(150)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('eine über zwei Stücke geteilte Folge ist kein Bild', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive('\u001b[?10')
    screen.receive('49h')
    vi.advanceTimersByTime(1_000)
    expect(settled).not.toHaveBeenCalled()
  })

  it('„Session is starting“ meldet das Wecken einmal und ist kein Bild', () => {
    const settled = vi.fn()
    const waking = vi.fn()
    const screen = settleDetector(settled, waking)
    screen.receive(ATTACHING)
    screen.receive('\u001b[2J\u001b[H  Session is ')
    screen.receive('starting…\r\n')
    screen.receive('\u001b[H  Session is starting…')
    vi.advanceTimersByTime(3_000)
    expect(waking).toHaveBeenCalledExactlyOnceWith('waking')
    expect(settled).not.toHaveBeenCalled()
  })

  it('„Starting background service…“ meldet den Dienst und ist kein Bild, auch geteilt', () => {
    const settled = vi.fn()
    const note = vi.fn()
    const screen = settleDetector(settled, note)
    screen.receive('\u001b[1tStarting backgr')
    screen.receive('ound service…\r\n')
    vi.advanceTimersByTime(3_000)
    expect(note).toHaveBeenCalledExactlyOnceWith('service')
    expect(settled).not.toHaveBeenCalled()
  })

  it('allgemein: eine kurze Zeile mit „…“ oder „...“ ist kein Bild, eine lange schon', () => {
    for (const line of ['Connecting to the service…\r\n', '  Loading plugins...\r\n']) {
      const settled = vi.fn()
      settleDetector(settled).receive(line)
      vi.advanceTimersByTime(1_000)
      expect(settled, line).not.toHaveBeenCalled()
    }
    const settled = vi.fn()
    settleDetector(settled).receive(`${'x'.repeat(61)}…`)
    vi.advanceTimersByTime(150)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('zwei Zeilen sind ein Bild, auch wenn die letzte mit „…“ endet', () => {
    const settled = vi.fn()
    settleDetector(settled).receive('Claude Code\r\nThinking…')
    vi.advanceTimersByTime(150)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('zeigt nach der Obergrenze, was da ist, auch wenn kein Bild kam', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive(ATTACHING)
    vi.advanceTimersByTime(SETTLE_GIVE_UP_MS - 1)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('eine Fehlermeldung nach „Attaching…“ ist ein Bild', () => {
    const settled = vi.fn()
    const screen = settleDetector(settled)
    screen.receive(ATTACHING)
    screen.receive('Error: session not found\r\n')
    vi.advanceTimersByTime(150)
    expect(settled).toHaveBeenCalledOnce()
  })
})

describe('Platzhalter-Zeilen', () => {
  it('erkennt nur Zeilen, die ganz Platzhalter sind', () => {
    expect(isPlaceholderLine('  Attaching…')).toBe(true)
    expect(isPlaceholderLine('Starting background service...')).toBe(true)
    expect(isPlaceholderLine('Waking session 6374620f…')).toBe(true)
    expect(isPlaceholderLine('  Waiting for session to redraw… · ctrl+z to detach')).toBe(true)
    expect(isPlaceholderLine('Error: session not found')).toBe(false)
    expect(isPlaceholderLine('')).toBe(false)
  })
})

describe('Aufgezeichneter Kaltstart (claude 2.1.336, Dienst vorher beendet)', () => {
  type Chunk = { ms: number; data: string }
  const background: { chunks: Chunk[] } = coldStart.steps[0]!
  const attach: { chunks: Chunk[] } = coldStart.steps[1]!

  /** Die Stücke mit ihren gemessenen Abständen. */
  function replay(
    chunks: Chunk[],
    screen: { receive(data: string): void },
    onChunk: (data: string) => void = () => {}
  ): void {
    let at = 0
    for (const chunk of chunks) {
      vi.advanceTimersByTime(chunk.ms - at)
      at = chunk.ms
      onChunk(chunk.data)
      screen.receive(chunk.data)
    }
  }

  it('was der Dienst beim Kaltstart zeigt, bevor die Session da ist, ist kein Bild', () => {
    const settled = vi.fn()
    const note = vi.fn()
    const untilReady = background.chunks.slice(
      0,
      background.chunks.findIndex(({ data }) => data.startsWith('backgrounded'))
    )
    expect(untilReady.some(({ data }) => data.includes('Starting background service'))).toBe(true)
    replay(untilReady, settleDetector(settled, note))
    vi.advanceTimersByTime(5_000)
    expect(settled).not.toHaveBeenCalled()
    expect(note).toHaveBeenCalledExactlyOnceWith('service')
  })

  it('`claude attach`: kein Bild vor dem ersten echten, erst mit dem Banner von Claude Code', () => {
    const settled = vi.fn()
    let bannerSeen = false
    replay(attach.chunks, settleDetector(settled), (data) => {
      if (!bannerSeen) expect(settled, 'vor dem Banner').not.toHaveBeenCalled()
      if (data.includes('Claude Code')) bannerSeen = true
    })
    vi.advanceTimersByTime(SETTLE_GIVE_UP_MS)
    expect(bannerSeen).toBe(true)
    expect(settled).toHaveBeenCalledOnce()
  })
})

describe('Aufgezeichnetes Wecken einer gestoppten Session (claude 2.1.341, Windows)', () => {
  type Chunk = { ms: number; data: string }
  const chunks: Chunk[] = wake.steps[0]!.chunks

  it('„Waking session…“, „Attaching…“ und „Waiting for session to redraw…“ sind kein Bild, erst das Banner', () => {
    const settled = vi.fn()
    const note = vi.fn()
    const screen = settleDetector(settled, note)
    let bannerSeen = false
    let at = 0
    for (const chunk of chunks) {
      vi.advanceTimersByTime(chunk.ms - at)
      at = chunk.ms
      if (!bannerSeen) expect(settled, `vor dem Banner, bei ${chunk.ms} ms`).not.toHaveBeenCalled()
      if (chunk.data.includes('Claude Code')) bannerSeen = true
      screen.receive(chunk.data)
    }
    vi.advanceTimersByTime(SETTLE_GIVE_UP_MS)
    expect(bannerSeen).toBe(true)
    expect(settled).toHaveBeenCalledOnce()
    expect(note).toHaveBeenCalledExactlyOnceWith('waking')
  })
})
