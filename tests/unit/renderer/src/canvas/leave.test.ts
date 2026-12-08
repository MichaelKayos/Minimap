import { describe, expect, it, vi } from 'vitest'
import { RETRY_MS, WRITE_ATTEMPTS, canLeave, flushWithRetries } from '../../../../../src/renderer/src/canvas/leave'

describe('flushWithRetries', () => {
  it('schreibt einmal, wenn es gelingt, ohne zu warten', async () => {
    const flush = vi.fn().mockResolvedValue(true)
    const wait = vi.fn().mockResolvedValue(undefined)
    expect(await flushWithRetries(flush, wait)).toBe(true)
    expect(flush).toHaveBeenCalledTimes(1)
    expect(wait).not.toHaveBeenCalled()
  })
  it('wartet vor jedem weiteren Versuch und hört beim Erfolg auf', async () => {
    const flush = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const wait = vi.fn().mockResolvedValue(undefined)
    expect(await flushWithRetries(flush, wait)).toBe(true)
    expect(flush).toHaveBeenCalledTimes(2)
    expect(wait).toHaveBeenCalledExactlyOnceWith(RETRY_MS)
  })
  it('gibt nach dem dritten Fehlschlag auf', async () => {
    const flush = vi.fn().mockResolvedValue(false)
    const wait = vi.fn().mockResolvedValue(undefined)
    expect(await flushWithRetries(flush, wait)).toBe(false)
    expect(flush).toHaveBeenCalledTimes(WRITE_ATTEMPTS)
    expect(wait).toHaveBeenCalledTimes(WRITE_ATTEMPTS - 1)
  })
})

describe('canLeave', () => {
  it('lässt gehen, wenn alles geschrieben ist, ohne zu fragen', async () => {
    const discard = vi.fn()
    expect(await canLeave(true, false, discard)).toBe(true)
    expect(discard).not.toHaveBeenCalled()
  })
  it('fragt, wenn das Schreiben scheiterte oder Text vorgemerkt bleibt, und geht nur bei „Verwerfen“', async () => {
    expect(await canLeave(false, false, () => Promise.resolve(false))).toBe(false)
    expect(await canLeave(true, true, () => Promise.resolve(false))).toBe(false)
    expect(await canLeave(false, true, () => Promise.resolve(true))).toBe(true)
    expect(await canLeave(true, true, () => Promise.resolve(true))).toBe(true)
  })
  it('wartet auf die Antwort der Rückfrage', async () => {
    let answer!: (value: boolean) => void
    const left = canLeave(false, false, () => new Promise<boolean>((resolve) => (answer = resolve)))
    let settled = false
    void left.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    answer(true)
    expect(await left).toBe(true)
  })
})
