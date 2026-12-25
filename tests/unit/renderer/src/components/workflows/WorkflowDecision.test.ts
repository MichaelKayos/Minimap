import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import PendingDecisions from '@src/renderer/src/components/workflows/monitor/PendingDecisions.vue'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { mountWithApp } from '@tests/unit/mount'
import { startWorkflow, advanceWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import type { HistoryEntry } from '@src/shared/session'
import { createFakeApi } from '@tests/unit/fake-api'
import { sid } from '@tests/fakes/session-id'
import WorkflowDecision from '@src/renderer/src/components/workflows/decisions/WorkflowDecision.vue'

function question() {
  const box = { x: 0, y: 0, width: 40, height: 40 }
  const definition: WorkflowDefinition = {
    id: 'w',
    version: '1',
    name: 'Plan',
    nodes: [
      { ...box, id: 's', kind: 'start' },
      {
        ...box,
        id: 'a',
        kind: 'human',
        settings: {
          completion: 'confirmation',
          artifact: 'review.md',
          reason: 'Abnahme',
          impact: 'Veröffentlichen',
          humanFields: [{ name: 'count', type: 'number', required: true }]
        }
      },
      { ...box, id: 'e', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'a' },
      { id: 'two', sourceId: 'a', targetId: 'e' }
    ]
  }
  const result = startWorkflow(definition, 'run')
  if ('reason' in result) throw Error(result.reason)
  const cmd = result.commands[0]!
  const { runId, revision, invocationId, nodeId } = cmd
  const questionId = JSON.stringify({ runId, revision, invocationId, nodeId })
  const wait = advanceWorkflow(definition, result.state, { runId, revision, invocationId, kind: 'ask', questionId })
  if ('reason' in wait) throw Error(wait.reason)
  const run: WorkflowRun = {
    definition,
    runId,
    checkpoints: [{ sequence: 1, kind: 'ask', state: wait.state, at: 0, issued: [], questionId, invocationId }]
  }
  return { run, invocationId, questionId }
}
function open() {
  return mountWithApp(WorkflowDecision, { props: question() })
}

describe('Lokale Workflow-Entscheidung', () => {
  it('zeigt die Folgen und übermittelt eine belegte, typisierte Entscheidung genau einmal', async () => {
    const { wrapper } = open()
    expect(wrapper.text()).toContain('review.md')
    expect(wrapper.text()).toContain('Abnahme')
    expect(wrapper.text()).toContain('Veröffentlichen')
    const form = wrapper.get('form')
    await form.trigger('submit')
    expect(wrapper.emitted('answer')).toBeUndefined()
    await wrapper.get('select').setValue('accept')
    await wrapper.get('textarea').setValue('Bericht gelesen')
    await wrapper.get('input').setValue('x')
    await form.trigger('submit')
    expect(wrapper.emitted('answer')).toBeUndefined()
    await wrapper.get('input').setValue('2')
    await form.trigger('submit')
    await form.trigger('submit')
    expect(wrapper.emitted('answer')).toHaveLength(1)
    expect(wrapper.emitted('answer')![0]).toEqual([
      { answer: expect.stringContaining('"count":2') },
      expect.any(Function)
    ])
    wrapper.unmount()
  })
  it('erlaubt nach einer bestätigten Ablehnung wegen veraltetem Prüfpunkt eine neue Entscheidung', async () => {
    const { run } = question()
    const { wrapper } = mountWithApp(PendingDecisions, { props: { run, point: run.checkpoints[0]! } })
    const store = useWorkflowRunsStore()
    const change = vi
      .spyOn(store, 'change')
      .mockImplementationOnce(async () => {
        store.problem = 'stale'
        return undefined
      })
      .mockResolvedValue('run')
    await wrapper.get('select').setValue('accept')
    await wrapper.get('textarea').setValue('Bericht gelesen')
    await wrapper.get('input').setValue('2')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[type=submit]').attributes('disabled')).toBeUndefined()
    await wrapper.get('textarea').setValue('Bericht erneut geprüft')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(change).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[type=submit]').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
  it('verwirft eine veraltete Frage', async () => {
    const { wrapper } = open()
    await wrapper.setProps({ questionId: 'fremd' })
    expect(wrapper.find('form').exists()).toBe(false)
    wrapper.unmount()
  })
  describe('mit Werten aus der Session', () => {
    const reply = (values: unknown): HistoryEntry[] => [
      { kind: 'message', role: 'user', text: 'Nenne sie als ```minimap-values' },
      { kind: 'message', role: 'assistant', text: '```minimap-values\n' + JSON.stringify(values) + '\n```' }
    ]
    /** Dieselbe Frage, gestellt von einem Auftrag an die Session `abc`. */
    function openPrompt(history: () => Promise<HistoryEntry[]>) {
      const { run, invocationId, questionId } = question()
      const own = JSON.stringify({ ...JSON.parse(questionId), sessionId: sid('abc') })
      const task = run.definition.nodes[1]!
      task.kind = 'prompt'
      task.settings = { completion: 'confirmation', outputs: [{ name: 'count', type: 'number', required: true }] }
      const point = run.checkpoints[0]!
      point.state.pending[0]!.questionId = own
      const read = vi.fn(history)
      const api = createFakeApi({ sessions: { history: read } })
      return { read, ...mountWithApp(WorkflowDecision, { api, props: { run, invocationId, questionId: own } }) }
    }

    it('füllt sie als Vorschlag vor und gibt sie erst nach der Bestätigung weiter', async () => {
      const { wrapper, read } = openPrompt(async () => reply({ count: 3, fremd: 1 }))
      expect(read).not.toHaveBeenCalled()
      await wrapper.get('select').setValue('accept')
      await flushPromises()
      expect(read).toHaveBeenCalledWith(sid('abc'))
      expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('3')
      expect(wrapper.text()).toContain('Vorschlag des Agenten')
      await wrapper.get('form').trigger('submit')
      expect(wrapper.emitted('answer')).toBeUndefined()
      await wrapper.get('textarea').setValue('Bericht gelesen')
      await wrapper.get('form').trigger('submit')
      expect(wrapper.emitted('answer')![0]![0]).toEqual({ answer: expect.stringContaining('"values":{"count":3}') })
      wrapper.unmount()
    })
    it('zeigt einen geänderten Wert nicht mehr als Vorschlag', async () => {
      const { wrapper } = openPrompt(async () => reply({ count: 3 }))
      await wrapper.get('select').setValue('accept')
      await flushPromises()
      await wrapper.get('input').setValue('4')
      expect(wrapper.text()).not.toContain('Vorschlag des Agenten')
      wrapper.unmount()
    })
    it.each([
      ['falschem Typ', async () => reply({ count: 'drei' })],
      ['nicht lesbarem Verlauf', async () => Promise.reject(new Error('weg'))]
    ])('lässt das Feld bei %s leer', async (_, history) => {
      const { wrapper } = openPrompt(history)
      await wrapper.get('select').setValue('accept')
      await flushPromises()
      expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('')
      expect(wrapper.text()).not.toContain('Vorschlag des Agenten')
      wrapper.unmount()
    })
  })
})
