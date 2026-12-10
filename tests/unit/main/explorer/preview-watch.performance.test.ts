/**
 * Leistungsvertrag der Vorschau (technik/167, Konvention terminal/53): zählt
 * Vorgänge mit falscher Uhr, misst nie Zeit.
 */
import { absolutePath, entryPath } from '@src/shared/brands'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FilePreview } from '@src/shared/explorer'
import { watchPreview } from '@src/main/explorer/preview-watch'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'

const log = { error: vi.fn(), info: vi.fn() }
let close: (() => void) | undefined

/**
 * Leistungsvertrag (technik/167): So oft fragt eine offene Vorschau den Stand
 * einer unveränderten Datei ab. Gezählt mit falscher Uhr, ohne Zeit zu messen.
 * Vorher: 120 je Minute (alle 500 ms). Jetzt: 500 ms in den ersten 5 s nach
 * einer Änderung, 1 s bis 30 s, danach 2 s.
 */
describe('Leistungsvertrag: Abfragen je Minute einer unveränderten Vorschau', () => {
  afterEach(() => {
    vi.useRealTimers()
    close?.()
  })

  it('höchstens 50 in der ersten Minute, 30 in jeder weiteren; eine Änderung gilt sofort wieder im Grundabstand', async () => {
    vi.useFakeTimers()
    let stamp = 'eins'
    const stat = vi.fn(async () => ({ kind: 'file', identity: 'i', stamp, executable: false, writable: true }))
    const files = {
      stat,
      writing: () => ({ busy: false, stamp: 0 }),
      readBytes: async () => ({ reason: 'missing' })
    } as unknown as EnvironmentFiles
    const shown: FilePreview[] = []
    close = watchPreview(files, absolutePath('/umgebung'), entryPath('a.txt'), (preview) => shown.push(preview), log)

    await vi.advanceTimersByTimeAsync(60_000 - 1)
    expect(stat).toHaveBeenCalledTimes(50)
    expect(shown).toHaveLength(1)

    stat.mockClear()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(stat).toHaveBeenCalledTimes(30)

    // Nach einer Änderung kommt sie nach höchstens einem langen Abstand, danach wieder alle 500 ms.
    stamp = 'zwei'
    await vi.advanceTimersByTimeAsync(2_000)
    expect(shown).toHaveLength(2)
    stat.mockClear()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(stat).toHaveBeenCalledTimes(4)
  })
})
