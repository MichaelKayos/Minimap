import { describe, expect, it } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import { handoverMaterial } from '@src/shared/sessions/session-handover'

const said = (role: 'user' | 'assistant', text: string): HistoryEntry => ({ kind: 'message', role, text })
const tool = (name: string, target?: string): HistoryEntry => ({ kind: 'tool', name, subagent: false, target })

describe('Was sich aus einem Verlauf übernehmen lässt', () => {
  it('nimmt die letzte Nachricht mit Text und die letzte Antwort mit Text', () => {
    const history = [
      said('user', 'alt'),
      said('assistant', 'erste'),
      said('user', ' neu '),
      said('assistant', 'zweite')
    ]
    expect(handoverMaterial([...history, said('assistant', ' \n')])).toEqual({
      ask: 'neu',
      latest: 'zweite',
      files: []
    })
  })

  it('nennt nur geänderte Dateien, jede einmal', () => {
    const history = [
      tool('Read', 'gelesen.ts'),
      tool('Edit', 'a.ts'),
      tool('Bash', 'rm b.ts'),
      tool('Write', 'neu.ts'),
      tool('Edit', 'a.ts'),
      tool('NotebookEdit', 'heft.ipynb'),
      tool('Edit')
    ]
    expect(handoverMaterial(history).files).toEqual(['a.ts', 'neu.ts', 'heft.ipynb'])
  })

  it('gibt aus einem leeren Verlauf nichts her', () => {
    expect(handoverMaterial([])).toEqual({ ask: '', latest: '', files: [] })
  })
})
