import { describe, it, expect, vi } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { absolutePath } from '@src/shared/brands'
import type { TurnInput, TurnEvent } from '@src/shared/agent-provider'
import { askWorkflowAssistant } from '@src/main/workflows/assistant'
import { applySuggestion, qualityFindings } from '@src/shared/workflows/assistant'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { editWorkflow } from '@src/shared/workflows/edit'

const environment = absolutePath('/a')
const doc: WorkflowDefinition = {
  id: 'w',
  name: 'Review',
  nodes: [],
  flows: [],
  lanes: [],
  settings: { internal: 'private' }
}
const instructions = 'Prüfe vor der Abnahme'
const request = { definition: doc, instructions, mode: 'draft' as const }
const task = { kind: 'task', type: 'human', name: 'Freigabe' }
function setup(body: unknown = { changes: [task] }) {
  const started = vi.fn()
  const allow = vi.fn(async () => true)
  const authStatus = vi.fn(async (): Promise<'signed-in' | 'signed-out'> => 'signed-in')
  const provider = {
    id: 'demo',
    authStatus,
    turns: {
      async *startTurn(input: TurnInput): AsyncGenerator<TurnEvent> {
        started(input)
        yield { kind: 'session-bound', sessionId: input.session.id }
        yield { kind: 'result', decision: { kind: 'reply', body: JSON.stringify(body) } }
      }
    }
  }
  const ports = {
    provider,
    allow,
    known: async () => false,
    lease: async <T>(_: string, work: () => Promise<T>) => work(),
    promptText: catalogueTexts('en')
  }
  const ask = () => askWorkflowAssistant(ports, environment, request, new AbortController().signal)
  return { ask, started, allow, authStatus, ports }
}
describe('Workflow-Assistent', () => {
  it('benötigt ausdrückliche Freigabe und eine verfügbare Anmeldung', async () => {
    const { ask, allow, authStatus, started } = setup()
    allow.mockResolvedValueOnce(false)
    expect(await ask()).toEqual({ reason: 'denied' })
    expect(authStatus).not.toHaveBeenCalled()
    authStatus.mockResolvedValueOnce('signed-out')
    expect(await ask()).toEqual({ reason: 'auth' })
    expect(started).not.toHaveBeenCalled()
  })
  it('erzeugt über eine neue Lesesession einen geprüften, rückgängig zu machenden Entwurf', async () => {
    const { ask, started } = setup()
    const reply = await ask()
    expect(started).toHaveBeenCalledWith(
      expect.objectContaining({ capabilityProfile: 'read-only', session: expect.objectContaining({ kind: 'new' }) })
    )
    expect(started.mock.calls[0]![0].prompt).not.toContain('private')
    if (!('changes' in reply)) throw Error('kein Entwurf')
    const history = applySuggestion({ past: [], future: [], present: doc }, reply.changes[0]!)
    if ('reason' in history) throw Error(history.reason)
    expect(history.present.nodes.map((n) => n.kind)).toEqual(['start', 'human', 'end'])
    expect(validateWorkflow(history.present).canStart).toBe(true)
    expect(editWorkflow(history, { kind: 'undo' })).toMatchObject({ present: doc })
  })
  it('wendet unbekannte Zuordnungen und unerlaubte Operationen nicht an', async () => {
    const reply = await setup({ changes: [{ ...task, type: 'agent', agentId: 'agent:fremd', skill: 'extern' }] }).ask()
    if (!('changes' in reply)) throw Error('kein Vorschlag')
    expect(reply.changes[0]?.unresolved).toEqual(['agent:fremd', 'extern'])
    expect(applySuggestion({ past: [], present: doc, future: [] }, reply.changes[0]!)).toHaveProperty('reason')
    expect(await setup({ changes: [{ ...task, command: 'test' }] }).ask()).toEqual({ reason: 'invalid' })
  })
  it('liefert für die Analyse nur Hinweise und lehnt sensible Eingaben ab', async () => {
    const { ports } = setup({ notes: ['Rechte prüfen'] })
    const signal = new AbortController().signal
    expect(await askWorkflowAssistant(ports, environment, { ...request, mode: 'analysis' }, signal)).toEqual({
      notes: ['Rechte prüfen']
    })
    expect(await askWorkflowAssistant(ports, environment, { ...request, instructions: 'Bearer abc' }, signal)).toEqual({
      reason: 'sensitive'
    })
    expect(await askWorkflowAssistant({ ...ports, provider: undefined }, environment, request, signal)).toEqual({
      reason: 'unavailable'
    })
  })
  it('begrenzt Änderungen auf die gewählte Aufgabe', async () => {
    const definition = {
      ...doc,
      nodes: ['a', 'b'].map((id) => ({ kind: 'human' as const, id, x: 0, y: 0, width: 100, height: 40 }))
    }
    const { ports } = setup({ changes: [{ kind: 'rename', id: 'a', name: 'Freigabe' }] })
    const edit = { ...request, mode: 'edit' as const, definition }
    const signal = new AbortController().signal
    expect(await askWorkflowAssistant(ports, environment, { ...edit, selection: 'b' }, signal)).toEqual({
      reason: 'invalid'
    })
    expect(await askWorkflowAssistant(ports, environment, { ...edit, selection: 'a' }, signal)).toHaveProperty(
      'changes'
    )
  })
  it('findet Rechte, Aufwand, Schleifen und fehlende Fehlerpfade ohne Aufruf', () => {
    const node = {
      id: 'a',
      kind: 'service' as const,
      x: 0,
      y: 0,
      width: 140,
      height: 80,
      settings: { rights: 'full', retries: 5 }
    }
    const graph = { ...doc, nodes: [node], flows: [{ id: 'loop', sourceId: 'a', targetId: 'a' }] }
    expect(qualityFindings(graph).map((f) => f.code)).toEqual(
      expect.arrayContaining(['rights', 'effort', 'cycle', 'recovery'])
    )
  })
})
