// Die Zeile unter einem Vorschlag des Assistenten (infrastructure/24): vorher ein `switch` in AssistantProposal.vue.
import { describe, expect, it } from 'vitest'
import { proposalSummary } from '@src/renderer/src/workflows/proposal-summary'

const kinds = { prompt: 'Prompt', agent: 'Agent', human: 'Mensch' }

describe('proposalSummary', () => {
  it('nennt Name, Anweisung oder Bedingung der Änderung', () => {
    expect(proposalSummary({ kind: 'rename', id: 'a', name: 'Neu' }, kinds)).toBe('Neu')
    expect(proposalSummary({ kind: 'instruction', id: 'a', prompt: 'Tu es' }, kinds)).toBe('Tu es')
    expect(proposalSummary({ kind: 'condition', id: 'a', condition: 'x' }, kinds)).toBe('x')
  })

  it('nennt bei einer Aufgabe Art, Name, Agent, Skill und Prompt, ohne Lücken', () => {
    const task = { kind: 'task', type: 'agent', name: 'Prüfen', agentId: 'rev', prompt: 'los' } as const
    expect(proposalSummary(task, kinds)).toBe('Agent · Prüfen · rev · los')
  })
})
