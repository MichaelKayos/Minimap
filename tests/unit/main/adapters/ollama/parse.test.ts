import { describe, expect, it } from 'vitest'
import { parseShow, parseTags, parseVersion } from '@src/main/adapters/ollama/parse'
import { ollamaFixture } from '@tests/fakes/ollama-server'

const fixture = (name: string): unknown => JSON.parse(ollamaFixture(name))

describe('Antworten von Ollama', () => {
  it('liest die Version und lehnt eine Antwort ohne Version ab', () => {
    expect(parseVersion(fixture('version.json'))).toBe('0.40.24')
    expect(parseVersion({ status: 'ok' })).toBeUndefined()
    expect(parseVersion({ version: '   ' })).toBeUndefined()
    expect(parseVersion(undefined)).toBeUndefined()
  })

  it('liest Name, Größe, Fähigkeiten und Kontext aus /api/tags', () => {
    expect(parseTags(fixture('tags.json'))).toEqual([
      { name: 'gemma3:1b', size: 806067407, capabilities: ['completion'], contextLength: 32768 },
      { name: 'llama3.2:1b', size: 1321098329, capabilities: ['completion', 'tools'], contextLength: 131072 },
      { name: 'qwen3:1.7b', size: 1359293444, capabilities: ['completion', 'tools', 'thinking'], contextLength: 40960 }
    ])
  })

  it('lässt unbekannte Fähigkeiten weg und ungültige Einträge fallen', () => {
    const body = {
      models: [
        { name: 'neu:1b', size: 1, capabilities: ['completion', 'vision', 'tools', 7, 'tools'] },
        { name: '--gefährlich', size: 1 },
        { name: 'alt:1b' },
        { size: 3 },
        'kein Objekt'
      ]
    }
    expect(parseTags(body)).toEqual([
      { name: 'neu:1b', size: 1, capabilities: ['completion', 'tools'] },
      { name: 'alt:1b', size: 0 }
    ])
    expect(parseTags({ modelle: [] })).toBeUndefined()
  })

  it('liest Fähigkeiten und Kontext laut Modell aus /api/show', () => {
    expect(parseShow(fixture('show-qwen3_1.7b.json'))).toEqual({
      capabilities: ['completion', 'tools', 'thinking'],
      contextLength: 40960
    })
    expect(parseShow(fixture('show-llama3.2_1b.json'))).toEqual({
      capabilities: ['completion', 'tools'],
      contextLength: 131072
    })
    expect(parseShow(fixture('show-gemma3_1b.json'))).toEqual({ capabilities: ['completion'], contextLength: 32768 })
  })

  it('setzt ohne Familie oder gültigen Kontext keine Länge und ohne Fähigkeiten keine', () => {
    expect(parseShow({ model_info: { 'qwen3.context_length': 4096 } })).toEqual({ capabilities: [] })
    expect(parseShow({ model_info: { 'general.architecture': 'x', 'x.context_length': -1 } })).toEqual({
      capabilities: []
    })
    expect(parseShow({ capabilities: 'tools' })).toEqual({ capabilities: [] })
    expect(parseShow('kaputt')).toBeUndefined()
  })
})
