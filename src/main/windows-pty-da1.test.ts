import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { da1Responder, DA1_ANSWER } from './windows-pty-da1'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Antwort auf DA1 des mitgelieferten ConPTY', () => {
  it('lässt die Oberfläche antworten, wenn sie es rechtzeitig tut', () => {
    const write = vi.fn()
    const da1 = da1Responder(write)
    da1.output('\u001b[c')
    vi.advanceTimersByTime(100)
    expect(da1.input('\u001b[?1;2c')).toBe('\u001b[?1;2c')
    vi.advanceTimersByTime(1_000)
    expect(write).not.toHaveBeenCalled()
  })

  it('antwortet selbst nach 150 ms und verwirft die späte Antwort der Oberfläche', () => {
    const write = vi.fn()
    const da1 = da1Responder(write)
    da1.output('\u001b[c')
    vi.advanceTimersByTime(149)
    expect(write).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(write).toHaveBeenCalledWith(DA1_ANSWER)

    expect(da1.input('a\u001b[?1;2cb')).toBe('ab')
    // Nur die eine späte Antwort: eine spätere Antwort an das Programm bleibt.
    expect(da1.input('\u001b[?1;2c')).toBe('\u001b[?1;2c')
  })

  it('verwirft eine Antwort nach mehr als 5 s nicht mehr', () => {
    const write = vi.fn()
    const da1 = da1Responder(write)
    da1.output('\u001b[0c')
    vi.advanceTimersByTime(5_200)
    expect(write).toHaveBeenCalledOnce()
    expect(da1.input('\u001b[?1;2c')).toBe('\u001b[?1;2c')
  })

  it('achtet nur auf die erste Abfrage beim Start', () => {
    const write = vi.fn()
    const da1 = da1Responder(write)
    da1.output('Hallo')
    da1.output('\u001b[c')
    vi.advanceTimersByTime(1_000)
    expect(write).not.toHaveBeenCalled()
    expect(da1.input('x')).toBe('x')
  })
})
