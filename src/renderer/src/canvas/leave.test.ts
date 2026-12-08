import { describe, expect, it, vi } from 'vitest'
import { RETRY_MS, WRITE_ATTEMPTS, canLeave, flushWithRetries } from './leave'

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
  it('lässt gehen, wenn alles geschrieben ist, ohne zu fragen', () => {
    const discard = vi.fn()
    expect(canLeave(true, false, discard)).toBe(true)
    expect(discard).not.toHaveBeenCalled()
  })
  it('fragt, wenn das Schreiben scheiterte oder Text vorgemerkt bleibt', () => {
    expect(canLeave(false, false, () => false)).toBe(false)
    expect(canLeave(true, true, () => false)).toBe(false)
    expect(canLeave(false, true, () => true)).toBe(true)
  })
})
