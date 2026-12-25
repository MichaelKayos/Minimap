import { describe, expect, it } from 'vitest'
import type { OllamaModel, OllamaStatus } from '@src/shared/sessions/ollama'
import { ollamaCommand, ollamaPick, ollamaStartable, ollamaStartState } from '@src/renderer/src/sessions/ollama-start'

const model = (name: string, tools: boolean): OllamaModel => ({
  name,
  size: 1,
  tools,
  thinking: false,
  contextLength: null
})
const ready = (models: OllamaModel[]): OllamaStatus => ({ availability: { state: 'ready', version: '0.13.0' }, models })

describe('Ollama im Startdialog (ollama-integration/08, G19)', () => {
  it.each([
    [{ availability: { state: 'not-installed' }, models: [] } as OllamaStatus, 'missing', undefined],
    [{ availability: { state: 'not-running' }, models: [] } as OllamaStatus, 'stopped', 'ollama serve'],
    [ready([]), 'empty', 'ollama pull qwen3:1.7b'],
    [{ ...ready([]), modelsReason: 'unreadable' } as OllamaStatus, 'unreadable', undefined],
    [ready([model('gemma3:1b', false)]), 'no-tools', 'ollama pull qwen3:1.7b'],
    [ready([model('gemma3:1b', false), model('qwen3:1.7b', true)]), 'ready', undefined]
  ] as const)('Zustand und Befehl zum Kopieren', (status, state, command) => {
    expect(ollamaStartState(status)).toBe(state)
    expect(ollamaCommand(state)).toBe(command)
  })

  it('startet nur mit einem Modell; ohne Werkzeuge als „Nur Chat“ (G6)', () => {
    expect(
      ['missing', 'stopped', 'empty', 'unreadable', 'no-tools', 'ready'].map((s) => ollamaStartable(s as never))
    ).toEqual([false, false, false, false, true, true])
  })

  it('wählt die bisherige Wahl, sonst die Vorgabe des Ordners, sonst das erste auf diesem Rechner', () => {
    const models = [model('a', true), model('b', false)]
    expect(ollamaPick(models, 'b', 'a')).toBe('b')
    expect(ollamaPick(models, '', 'b')).toBe('b')
    expect(ollamaPick(models, 'weg', 'fehlt')).toBe('a')
    expect(ollamaPick([], 'a', 'a')).toBe('')
    const cloud = { ...model('wolke', true), cloud: true as const }
    expect(ollamaPick([cloud, ...models], '', null)).toBe('a')
    expect(ollamaPick([cloud], '', null)).toBe('')
    expect(ollamaPick([cloud], '', 'wolke')).toBe('wolke')
  })
})
