/** Die Datei wird auch ersetzt, wenn unter Windows gerade jemand die alte liest; dauerhaft gesperrt bleibt ein Fehler. */
import { rename } from 'node:fs/promises'
import { beforeEach, expect, it, vi } from 'vitest'
import { renameWithRetry } from '@src/main/adapters/rename-with-retry'

vi.mock('node:fs/promises', () => ({ rename: vi.fn() }))

const locked = Object.assign(new Error('gesperrt'), { code: 'EPERM' })

beforeEach(() => void vi.mocked(rename).mockReset())

it('versucht es erneut, bis die Datei frei ist', async () => {
  vi.mocked(rename).mockRejectedValueOnce(locked).mockRejectedValueOnce(locked).mockResolvedValueOnce()
  await expect(renameWithRetry('a.part', 'a')).resolves.toBeUndefined()
  expect(rename).toHaveBeenCalledTimes(3)
})

it('gibt nach dem letzten Versuch den Fehler weiter', async () => {
  vi.mocked(rename).mockRejectedValue(locked)
  await expect(renameWithRetry('a.part', 'a')).rejects.toBe(locked)
  expect(rename).toHaveBeenCalledTimes(5)
})
