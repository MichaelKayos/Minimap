import { describe, expect, it, vi } from 'vitest'
import { session, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import StartQuestionDialog from '@src/renderer/src/components/workflow/StartQuestionDialog.vue'
import { seedWorkflow } from './test-support'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import { sid } from '@tests/fakes/session-id'

const path = '.scratch/alpha/issues/02-zwei.md'

function mountQuestion(question = { path, sessionId: sid('live') }) {
  const { pinia, workflow } = seedWorkflow({ snapshot: { tickets: [ticket({ path, number: '02', title: 'Zwei' })] } })
  useSessionsStore(pinia).sessions = [session({ id: 'live', status: 'free', title: 'Arbeit am Zwei' })]
  const answer = vi.spyOn(useWorkflowBoardStore(), 'answerStart')
  const mounted = mountWithApp(StartQuestionDialog, { props: { question }, pinia, attach: true })
  return { ...mounted, workflow, answer }
}

describe('StartQuestionDialog', () => {
  it('fragt mit Nummer des Tickets, Titel und Wort der Session', () => {
    const { wrapper } = mountQuestion()
    expect(wrapper.get('h1').text()).toBe('#02 hat schon eine laufende Session')
    expect(wrapper.get('.start-question-text').text()).toContain('„Arbeit am Zwei“')
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual([
      '',
      'Abbrechen Esc',
      'Trotzdem neue starten',
      expect.stringMatching(/^Zur Session wechseln/)
    ])
    wrapper.unmount()
  })

  it('gibt den Fokus „Zur Session wechseln“, dem Knopf zum Bestätigen', () => {
    const { wrapper } = mountQuestion()
    expect(document.activeElement?.textContent).toContain('Zur Session wechseln')
    wrapper.unmount()
  })

  it('meldet „Zur Session wechseln“ über das Abschicken (auch Strg+Enter)', async () => {
    const { wrapper, answer } = mountQuestion()
    await wrapper.get('form').trigger('submit')
    expect(answer).toHaveBeenCalledWith('open')
    wrapper.unmount()
  })

  it('meldet „Trotzdem neue starten“', async () => {
    const { wrapper, answer } = mountQuestion()
    await wrapper.get('button.start-new').trigger('click')
    expect(answer).toHaveBeenCalledWith('new')
    wrapper.unmount()
  })

  it('gibt bei „Abbrechen“ den Fokus dem Knopf zurück, der fragte, und antwortet nur einmal', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { wrapper, answer } = mountQuestion()
    const cancel = wrapper.findAll('button').find((b) => b.text().startsWith('Abbrechen'))!
    await cancel.trigger('click')
    wrapper.get('dialog').element.dispatchEvent(new Event('close'))
    expect(answer).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledWith('cancel')
    await Promise.resolve()
    expect(document.activeElement).toBe(opener)
    wrapper.unmount()
    opener.remove()
  })

  it('nennt den Pfad, solange das Ticket unbekannt ist', () => {
    const { wrapper } = mountQuestion({ path: '.scratch/x/issues/09-x.md', sessionId: sid('live') })
    expect(wrapper.get('h1').text()).toBe('.scratch/x/issues/09-x.md hat schon eine laufende Session')
    wrapper.unmount()
  })
})
