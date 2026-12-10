import { describe, expect, it, vi } from 'vitest'
import { ackCounter, OUTPUT_FLOW, outputFlow } from '../../../../src/shared/terminal/output-flow'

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

  it('das Fenster bestätigt in Stücken von 5 000 Zeichen', () => {
    const ack = vi.fn()
    const processed = ackCounter(ack)
    processed(3_000)
    expect(ack).not.toHaveBeenCalled()
    processed(2_500)
    expect(ack).toHaveBeenCalledWith(5_500)
    processed(4_999)
    expect(ack).toHaveBeenCalledOnce()
  })
})
