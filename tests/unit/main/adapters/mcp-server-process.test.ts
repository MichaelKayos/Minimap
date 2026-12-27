/**
 * Die beobachtete Eingabe des MCP-Prozesses (Spec-Review P1-9): Endet sie leer oder bricht sie ab, sagt eine Zeile auf
 * stderr warum, statt dass der Server still mit Code 0 endet.
 */
import { PassThrough, type Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { watchedInput } from '@src/main/adapters/mcp-server-process'

async function text(stream: Readable): Promise<string> {
  let all = ''
  for await (const chunk of stream) all += String(chunk)
  return all
}

describe('Beobachtete Eingabe', () => {
  it('reicht den Inhalt unverändert weiter und meldet nichts', async () => {
    const warnings: string[] = []
    const source = new PassThrough()
    const watched = watchedInput(source, (line) => warnings.push(line))
    source.end('{"jsonrpc":"2.0"}\n')
    expect(await text(watched)).toBe('{"jsonrpc":"2.0"}\n')
    expect(warnings).toEqual([])
  })

  it('meldet auf stderr, wenn die Eingabe endet, bevor etwas kam', async () => {
    const warnings: string[] = []
    const source = new PassThrough()
    const watched = watchedInput(source, (line) => warnings.push(line))
    source.end()
    expect(await text(watched)).toBe('')
    expect(warnings).toEqual(['Minimap-MCP-Server: Die Eingabe (stdin) endete, bevor eine Nachricht kam.\n'])
  })

  it('meldet einen Abbruch mit seinem Code und endet, statt zu hängen', async () => {
    const warnings: string[] = []
    const source = new PassThrough()
    const watched = watchedInput(source, (line) => warnings.push(line))
    source.destroy(Object.assign(new Error('weg'), { code: 'EPIPE' }))
    expect(await text(watched)).toBe('')
    expect(warnings).toEqual(['Minimap-MCP-Server: Die Eingabe (stdin) brach ab (EPIPE).\n'])
  })
})
