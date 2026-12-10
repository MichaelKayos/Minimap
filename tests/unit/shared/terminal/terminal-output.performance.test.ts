/**
 * Leistungsvertrag der Ausgabe (terminal/53, Konvention: `*.performance.test.ts`
 * zählt Vorgänge und misst nie Zeit). Gezählt wird, wie oft `outputBatcher` die
 * Ausgabe eines Terminals weiterreicht; in `unixPty` und im Windows-Helfer geht
 * jede Weitergabe als eine Sendung an die Oberfläche. Die Zahlen sind der Stand
 * von heute (Takt `OUTPUT_BATCH_MS`), nicht eine Grenze, die jemand gewählt hat.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OUTPUT_BATCH_MS, outputBatcher } from '@src/shared/terminal/terminal-output'

afterEach(() => {
  vi.useRealTimers()
})

const MEGABYTE = 1024 * 1024
/** So viel liefert node-pty je Lesen höchstens (Größenordnung). */
const READ_BYTES = 64 * 1024

function counting() {
  vi.useFakeTimers()
  const sent: string[] = []
  return { sent, batcher: outputBatcher((data) => sent.push(data), OUTPUT_BATCH_MS) }
}

describe('Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß von 1 MB', () => {
  it('ein Stoß, der auf einmal eintrifft, ergibt zwei Sendungen: das erste Stück sofort, der Rest gebündelt', async () => {
    const { sent, batcher } = counting()
    for (let read = 0; read < MEGABYTE / READ_BYTES; read++) batcher.push('x'.repeat(READ_BYTES))
    await vi.advanceTimersByTimeAsync(1_000)
    batcher.end()
    expect(sent).toHaveLength(2)
    expect(sent.join('')).toHaveLength(MEGABYTE)
  })

  it('ein Stoß, der sich über 160 ms verteilt (alle 10 ms ein Lesen), ergibt eine Sendung je Lesen', async () => {
    const { sent, batcher } = counting()
    for (let read = 0; read < MEGABYTE / READ_BYTES; read++) {
      batcher.push('x'.repeat(READ_BYTES))
      await vi.advanceTimersByTimeAsync(10)
    }
    batcher.end()
    expect(sent).toHaveLength(MEGABYTE / READ_BYTES)
    expect(sent.join('')).toHaveLength(MEGABYTE)
  })

  it('1 MB in Zeilen zu 100 Byte, alle 1 ms eine Zeile (10,5 s), ergibt 2098 Sendungen, eine je 5-ms-Takt', async () => {
    const { sent, batcher } = counting()
    const line = 'y'.repeat(99) + '\n'
    const lines = Math.floor(MEGABYTE / line.length)
    for (let i = 0; i < lines; i++) {
      batcher.push(line)
      await vi.advanceTimersByTimeAsync(1)
    }
    await vi.advanceTimersByTimeAsync(1_000)
    batcher.end()
    expect(sent.join('')).toHaveLength(lines * line.length)
    expect(sent.length).toBe(2098)
  })
})
