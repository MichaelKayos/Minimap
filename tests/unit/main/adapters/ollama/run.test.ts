// Gesamtreview, Nutzerentscheidung 21.12.: Ollama meldet Denkschritte als Überlegung (`reasoning`) wie Claude und
// Codex, mit leerem Text an Beginn und Ende (native-agent-sessions/56). Bricht die Antwort ab, bleibt sie offen.
import { describe, expect, it } from 'vitest'
import { runLoop, type RunBody } from '@src/main/adapters/ollama/run'
import type { OllamaApi, OllamaChatPart } from '@src/main/ports/ollama-api'
import type { AbsolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'

function setup(parts: OllamaChatPart[], reply: Awaited<ReturnType<OllamaApi['chat']>>) {
  const events: RunBody[] = []
  const api: Pick<OllamaApi, 'chat'> = {
    async chat(_request, _signal, part) {
      for (const one of parts) part(one)
      return reply
    }
  }
  const run = runLoop(
    {
      api,
      registry: undefined,
      readOnly: true,
      model: { name: 'qwen3:1.7b', size: 1, tools: false, thinking: true, contextLength: 40960 },
      think: true,
      contextLength: 4096,
      text: catalogueTexts('en'),
      system: 'System',
      cwd: '/repo' as AbsolutePath,
      context: { model: 'qwen3:1.7b', messages: [] },
      save: async () => true,
      emit: (body) => events.push(body),
      ask: async () => 'deny',
      signal: new AbortController().signal
    },
    '2+2?'
  )
  return { run, events }
}

const done = { value: { doneReason: 'stop', promptTokens: 10, outputTokens: 5 } } as const
const shape = (events: RunBody[]) =>
  events.flatMap((event) =>
    event.kind === 'reasoning' || event.kind === 'text-delta' ? [`${event.kind}:${event.text}`] : []
  )

describe('Überlegung eines Ollama-Laufs', () => {
  it('rahmt die Denkschritte mit Beginn und Ende und schließt sie vor dem Text', async () => {
    const { run, events } = setup(
      [
        { kind: 'thinking', text: 'Hm, ' },
        { kind: 'thinking', text: 'vier.' },
        { kind: 'text', text: '4' }
      ],
      done
    )
    expect(await run).toEqual({ kind: 'completed' })
    expect(shape(events)).toEqual(['reasoning:', 'reasoning:Hm, ', 'reasoning:vier.', 'reasoning:', 'text-delta:4'])
    expect(events.every((event) => event.kind !== 'reasoning' || Number.isInteger(event.observedAt))).toBe(true)
  })

  it('schließt eine Überlegung ohne Text am Ende der Antwort', async () => {
    const { run, events } = setup([{ kind: 'thinking', text: 'Nur gedacht' }], done)
    await run
    expect(shape(events)).toEqual(['reasoning:', 'reasoning:Nur gedacht', 'reasoning:'])
  })

  it('lässt die Überlegung offen, wenn die Antwort abbricht', async () => {
    const { run, events } = setup([{ kind: 'thinking', text: 'Erst' }], { reason: 'canceled' })
    expect(await run).toEqual({ kind: 'interrupted' })
    expect(shape(events)).toEqual(['reasoning:', 'reasoning:Erst'])
  })

  it('schneidet die Überlegung an der Grenze des Antworttexts ab, ohne den Lauf zu beenden', async () => {
    const { run, events } = setup(
      [
        { kind: 'thinking', text: 'x'.repeat(150000) },
        { kind: 'thinking', text: 'y'.repeat(150000) },
        { kind: 'thinking', text: 'z' },
        { kind: 'text', text: '4' }
      ],
      done
    )
    expect(await run).toEqual({ kind: 'completed' })
    const texts = events.flatMap((event) => (event.kind === 'reasoning' ? [event.text] : []))
    expect(texts.every((text) => text.length <= 100000)).toBe(true)
    expect(texts.join('').length).toBe(256 * 1024)
    expect(texts.join('')).not.toContain('z')
    expect(texts.at(-1)).toBe('')
    expect(shape(events).at(-1)).toBe('text-delta:4')
  })
})
