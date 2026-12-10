import { describe, expect, it, vi } from 'vitest'
import { OUTPUT_FLOW, outputAcks, outputFlow } from '../../../../src/shared/terminal/output-flow'

const ptyFake = () => ({ pause: vi.fn(), resume: vi.fn() })

describe('Flusskontrolle der Ausgabe einer Shell (terminal/42)', () => {
  it('hält die PTY über 100 000 unbestätigten Zeichen an, einmal', () => {
    const pty = ptyFake()
    const flow = outputFlow(pty)
    flow.sent(OUTPUT_FLOW.highChars)
    expect(pty.pause).not.toHaveBeenCalled()
    flow.sent(1)
    flow.sent(50_000)
    expect(pty.pause).toHaveBeenCalledOnce()
  })

  it('liest erst unter 5 000 unbestätigten Zeichen weiter, einmal', () => {
    const pty = ptyFake()
    const flow = outputFlow(pty)
    flow.sent(120_000)
    flow.acked(110_000)
    expect(pty.resume).not.toHaveBeenCalled()
    flow.acked(6_000)
    flow.acked(5_000)
    expect(pty.resume).toHaveBeenCalledOnce()
    flow.sent(1_000)
    expect(pty.pause).toHaveBeenCalledOnce()
  })

  it('ohne Anhalten kein Weiterlesen; zu viel Bestätigtes zählt nicht unter null', () => {
    const pty = ptyFake()
    const flow = outputFlow(pty, { highChars: 10, lowChars: 2 })
    flow.acked(500)
    expect(pty.resume).not.toHaveBeenCalled()
    flow.sent(11)
    expect(pty.pause).toHaveBeenCalledOnce()
    flow.acked(10)
    expect(pty.resume).toHaveBeenCalledOnce()
  })

  it('beginnt nach dem Neuladen von vorn und liest weiter, auch wenn nie bestätigt wird (terminal/48)', () => {
    const pty = ptyFake()
    const flow = outputFlow(pty)
    flow.sent(150_000)
    expect(pty.pause).toHaveBeenCalledOnce()

    flow.reset()
    expect(pty.resume).toHaveBeenCalledOnce()
    flow.sent(OUTPUT_FLOW.highChars)
    expect(pty.pause).toHaveBeenCalledOnce()
    flow.reset()
    expect(pty.resume).toHaveBeenCalledOnce()
  })

  it('reset vergisst alles Unbestätigte und lässt eine angehaltene PTY weiterlesen (neu geöffnetes Terminal)', () => {
    const pty = ptyFake()
    const flow = outputFlow(pty)
    flow.reset()
    expect(pty.resume).not.toHaveBeenCalled()
    flow.sent(150_000)
    expect(pty.pause).toHaveBeenCalledOnce()
    flow.reset()
    expect(pty.resume).toHaveBeenCalledOnce()
    // Die alten 150 000 zählen nicht mehr.
    flow.sent(OUTPUT_FLOW.highChars)
    expect(pty.pause).toHaveBeenCalledOnce()
  })

  it('das Fenster behält höchstens ackChars - 1 zurück, und das liegt unter lowChars: Die PTY liest immer weiter', () => {
    expect(OUTPUT_FLOW.ackChars).toBeLessThanOrEqual(OUTPUT_FLOW.lowChars)
    expect(OUTPUT_FLOW.lowChars).toBeLessThan(OUTPUT_FLOW.highChars)
    // Zusammen: Hauptprozess und Fenster, Stücke krummer Größe, alles verarbeitet.
    const pty = ptyFake()
    const flow = outputFlow(pty)
    const acks = outputAcks((chars) => flow.acked(chars))
    const done: (() => void)[] = []
    for (const size of [70_001, 40_000, 3_333, 1, 4_998, 12_345]) {
      flow.sent(size)
      done.push(acks.received(size, true))
    }
    expect(pty.pause).toHaveBeenCalledOnce()
    done.forEach((callback) => callback())
    expect(pty.resume).toHaveBeenCalledOnce()
  })
})

describe('Bestätigungen des Fensters (terminal/42)', () => {
  it('sichtbar: bestätigt erst nach dem Verarbeiten, in Stücken ab 5 000 Zeichen', () => {
    const ack = vi.fn()
    const acks = outputAcks(ack)
    const first = acks.received(3_000, true)
    const second = acks.received(2_500, true)
    expect(ack).not.toHaveBeenCalled()
    first()
    expect(ack).not.toHaveBeenCalled()
    second()
    expect(ack).toHaveBeenCalledExactlyOnceWith(5_500)
    acks.received(4_999, true)()
    expect(ack).toHaveBeenCalledOnce()
  })

  it('verborgen: bestätigt schon beim Empfang, ohne auf die Zeitgeber des Fensters zu warten', () => {
    const ack = vi.fn()
    const acks = outputAcks(ack)
    const callback = acks.received(6_000, false)
    expect(ack).toHaveBeenCalledExactlyOnceWith(6_000)
    // Der Rückruf von xterm zählt nicht noch einmal.
    callback()
    expect(ack).toHaveBeenCalledOnce()
  })

  it('wird das Fenster verborgen, gilt alles Unterwegs als verarbeitet, und spätere Rückrufe zählen nicht doppelt', () => {
    const ack = vi.fn()
    const acks = outputAcks(ack)
    const first = acks.received(80_000, true)
    const second = acks.received(30_000, true)
    acks.received(4_000, true)()
    acks.hidden()
    expect(ack).toHaveBeenCalledExactlyOnceWith(114_000)
    first()
    second()
    acks.hidden()
    expect(ack).toHaveBeenCalledOnce()
  })

  it('verborgen mit großem Rückstand bei xterm: darüber wieder erst nach dem Verarbeiten (Speicher bleibt begrenzt)', () => {
    const ack = vi.fn()
    const acks = outputAcks(ack, { ackChars: 10, hiddenBacklogChars: 100 })
    acks.received(60, false)
    expect(ack).toHaveBeenLastCalledWith(60)
    const late = acks.received(60, false)
    expect(ack).toHaveBeenCalledOnce()
    late()
    expect(ack).toHaveBeenLastCalledWith(60)
    expect(ack).toHaveBeenCalledTimes(2)
  })
})
