import { describe, expect, it, vi } from 'vitest'
import { createGuestPartitions } from '@src/main/adapters/electron/guest-partitions'

describe('Partitionen der Gäste (S9)', () => {
  it('leert eine Partition erst, wenn ihr letzter Tab sie freigibt', async () => {
    const clear = vi.fn(async () => undefined)
    const partitions = createGuestPartitions(clear, vi.fn())
    partitions.acquire('studio:1:http://localhost:5173')
    partitions.acquire('studio:1:http://localhost:5173')
    await partitions.release('studio:1:http://localhost:5173')
    expect(clear).not.toHaveBeenCalled()
    expect(await partitions.release('studio:1:http://localhost:5173')).toBe(true)
    expect(clear).toHaveBeenCalledExactlyOnceWith('studio:1:http://localhost:5173')
  })

  it('lässt einen neuen Gast erst nach dem Leeren laden', async () => {
    let finish = () => {}
    const clear = vi.fn(() => new Promise<void>((done) => (finish = done)))
    const partitions = createGuestPartitions(clear, vi.fn())
    partitions.acquire('p')
    const released = partitions.release('p')
    partitions.acquire('p')
    let ready = false
    const waiting = partitions.ready('p').then(() => (ready = true))
    await Promise.resolve()
    await Promise.resolve()
    expect(ready).toBe(false)
    finish()
    await Promise.all([released, waiting])
    expect(ready).toBe(true)
    await expect(partitions.ready('p')).resolves.toBeUndefined()
  })

  it('protokolliert ein gescheitertes Leeren, statt zu werfen', async () => {
    const logError = vi.fn()
    const partitions = createGuestPartitions(() => Promise.reject(new Error('weg')), logError)
    partitions.acquire('p')
    expect(await partitions.release('p')).toBe(false)
    expect(logError).toHaveBeenCalledWith('Partition eines Browser-Tabs leeren', expect.any(Error))
  })
})
