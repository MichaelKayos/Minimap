import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { uid } from '@tests/fakes/inbox-snapshot'
import { ticket, openBoard } from './workflow-fixture'
import type { ReviewNotes, ReviewNote } from '@src/shared/workflow/review-notes'
import type { ReturnSnapshot } from '@src/shared/workflow/return-history'
import { workflow } from '@src/shared/contract/workflow'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import ReviewPage from '@src/renderer/src/components/workflow/ReviewPage.vue'

it('öffnet die letzte Rückgabe, fokussiert die nächste Korrektur und nimmt nur die letzte Gruppe zurück', async () => {
  const api = createFakeApi()
  const notes: ReviewNote[] = [1, 2, 3].map((n) => ({
    id: uid(n),
    kind: 'objection',
    version: 1,
    revision: 'old',
    status: 'open',
    text: 'Fokus ' + n,
    anchor: { kind: 'ticket' }
  }))
  const comments = notes.map((n) => '- Korrektur: ' + n.id + '@1 · Korrigiert ' + n.text).join('\n')
  notes[0]!.anchor = { kind: 'criterion', key: '#1 · Formular' }
  notes[1]!.anchor = { kind: 'runbook', key: uid(7) }
  const steps = [6, 7].map((n) => ({
    id: uid(n),
    type: 'manual' as const,
    name: 'Abschnitt ' + n,
    reference: '',
    environment: '',
    command: '',
    details: '',
    status: 'open' as const
  }))
  api.answer(workflow.runbook, () => ({ steps, version: '1' }))
  const current = ticket('02', {
    stage: 'verify',
    comments,
    criteria: [
      { label: 'Start', checked: false },
      { label: 'Formular', checked: false }
    ]
  })
  const original = {
    format: 1 as const,
    hash: 'first',
    path: current.path,
    title: 'Auftrag',
    description: 'Original',
    startedAt: 1,
    commit: null,
    criteria: [],
    sections: [],
    sources: []
  }
  const snapshot: ReturnSnapshot = {
    id: uid(4),
    at: 100,
    ticket: { ...current, comments: '', criteria: [{ checked: true, label: 'Formular' }] },
    confirmed: [0],
    evidence: [
      {
        pointId: 'criterion:0',
        revision: 'zuvor',
        anchorKey: 'Formular',
        target: 'point',
        text: 'Farbe geprüft',
        files: []
      }
    ],
    returnedHash: 'back',
    original,
    action: { kind: 'return', task: 'Zweiter Auftrag', selected: notes.map((n) => n.id) },
    notes,
    journal: [],
    code: null,
    chat: null,
    checks: [],
    independent: null,
    missing: ['code']
  }
  api.answer(workflow.returnHistory, () => ({
    entries: [{ ...snapshot, id: uid(5), action: { ...snapshot.action, task: 'Erster Auftrag' } }, snapshot]
  }))
  api.answer(workflow.assignment, () => ({ original: null, current: null }))
  let state: ReviewNotes = { notes: notes.map((n) => ({ ...n, status: 'handedOff', version: 2 })), journal: [] }
  api.answer(workflow.reviewNotes, () => state)
  api.answer(workflow.changeReviewNotes, ({ change }) => {
    if (!('targets' in change)) return { reason: 'invalid' }
    const changed = new Set(change.targets.map((n) => n.id))
    state = {
      journal: [],
      notes: state.notes.map((n) =>
        changed.has(n.id) ? { ...n, status: change.kind === 'confirm' ? 'done' : 'ready', version: n.version + 1 } : n
      )
    }
    if (change.kind === 'confirm')
      state.lastConfirmation = state.notes.filter((n) => changed.has(n.id)).map(({ id, version }) => ({ id, version }))
    return state
  })
  const { wrapper } = mountWithApp(ReviewPage, { api, attach: true })
  try {
    openBoard({ tickets: [current] })
    useWorkflowNavigationStore().openReview(current.path)
    await flushPromises()
    const panel = wrapper.get('.recheck')
    expect(panel.text()).toContain('Seit deiner letzten Prüfung')
    expect(panel.text()).toContain('Zweiter Auftrag')
    expect(panel.text()).toContain('Manuell bestätigt · Formular')
    expect(panel.text()).toContain('Farbe geprüft')
    expect(panel.text()).not.toContain('Erster Auftrag')
    expect(panel.text()).toContain('Vergleichsstand fehlt')
    expect(panel.text()).toContain('Korrigiert Fokus 1')
    expect(wrapper.get('.original').text()).toContain('Original')
    await panel.get('.inspect').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-criterion="1"]').element)
    await panel.get('.confirm-fix').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(panel.get('.confirm-fix').element)
    await panel.get('.confirm-all').trigger('click')
    await flushPromises()
    expect(panel.findAll('.confirm-fix')).toHaveLength(0)
    await panel.get('.undo-fix').trigger('click')
    await flushPromises()
    expect(panel.findAll('.confirm-fix')).toHaveLength(2)
    expect(state.notes.map((n) => n.status)).toEqual(['done', 'ready', 'ready'])
    await panel.get('.inspect').trigger('click')
    await flushPromises()
    expect(wrapper.get('[aria-current=step]').text()).toContain('Abschnitt 7')
    expect(document.activeElement).toBe(wrapper.get('[aria-current=step]').element)
    expect(api.workflow.decide).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})
