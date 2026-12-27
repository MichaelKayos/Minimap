// Ticket 29: Teilen eines Quizversuchs im DOM. Die Vorschau zeigt die Felder des Hauptprozesses und die Session; erst
// „Teilen“ ruft `quizShare` mit genau dieser Vorschau, „Abbrechen“ sendet nichts.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import QuizShare from '@src/renderer/src/components/interactions/QuizShare.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { QuizRunView } from '@src/shared/interactions/quiz-run-view'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const frame = {
  tasks: [
    { id: 'protocol', kind: 'short_text' as const, question: 'Welches Protokoll?', points: 1, hint: false },
    { id: 'why', kind: 'free_text' as const, question: 'Warum?', points: 1, hint: false }
  ]
}
const result: NonNullable<QuizRunView['result']> = {
  attemptId: 'try-1',
  mode: 'test',
  state: 'final',
  score: 100,
  possible: 200,
  verdict: 'no_threshold',
  failed: ['why'],
  tasks: [
    { taskId: 'protocol', status: 'correct', score: 100, possible: 100, answer: 'MCP' },
    { taskId: 'why', status: 'empty', score: 0, possible: 100 }
  ]
}
const item: FrameItem = {
  interactionId: 'i29',
  version: 1,
  sessionId: sid('s1'),
  state: 'published',
  block: 'quiz',
  purpose: 'quiz',
  question: { id: 'quiz', options: [] }
}

function mount(shown: FrameItem = item) {
  const api = createFakeApi()
  const shares: unknown[] = []
  api.answer(interactions.quizSharePreview, async ({ attemptId, choice }) => ({
    sessionId: sid('s1'),
    payload:
      choice.scope === 'aggregate'
        ? { quizId: 'q', quizVersion: 1, attemptId, scope: 'aggregate', score: 1, possible: 2 }
        : {
            quizId: 'q',
            quizVersion: 1,
            attemptId,
            scope: 'selected',
            answers: [{ itemId: 'protocol', answer: 'MCP' }]
          }
  }))
  api.answer(interactions.quizShare, async (input) => {
    shares.push(input)
    return { ...item, quizShared: [{ attemptId: 'try-1', scope: input.choice.scope, delivery: 'stored' as const }] }
  })
  const mounted = mountWithApp(QuizShare, { api, props: { item: shown, frame, result } })
  return { ...mounted, shares }
}

describe('Quizversuch teilen', () => {
  it('zeigt erst die Felder und die Session und teilt nur nach Bestätigung', async () => {
    const { wrapper, shares } = mount()
    await wrapper.get('[data-test="quiz-share-start"]').trigger('click')
    await flushPromises()
    const preview = wrapper.get('[data-test="quiz-share-preview"]').text()
    expect(preview).toContain('An Claude')
    expect(preview).toContain('score')
    expect(preview).not.toContain('MCP')
    expect(shares).toEqual([])
    await wrapper.get('[data-test="quiz-share-confirm"]').trigger('click')
    await flushPromises()
    expect(shares).toMatchObject([
      { attemptId: 'try-1', choice: { scope: 'aggregate' }, payload: { score: 1, possible: 2 }, sessionId: 's1' }
    ])
  })

  it('bietet bei ausgewählten Antworten nur beantwortete Aufgaben an und sendet beim Abbrechen nichts', async () => {
    const { wrapper, shares } = mount()
    await wrapper.get('[data-test="quiz-share-start"]').trigger('click')
    await wrapper.get('[data-test="quiz-share-selected"]').setValue(true)
    await flushPromises()
    expect(wrapper.find('[data-test="quiz-share-task-why"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="quiz-share-preview"]').exists()).toBe(false)
    await wrapper.get('[data-test="quiz-share-task-protocol"]').setValue(true)
    await flushPromises()
    expect(wrapper.get('[data-test="quiz-share-preview"]').text()).toContain('Welches Protokoll?')
    await wrapper.get('[data-test="quiz-share-cancel"]').trigger('click')
    await flushPromises()
    expect(shares).toEqual([])
    expect(wrapper.find('[data-test="quiz-share-start"]').exists()).toBe(true)
  })

  it('zeigt einen geteilten Versuch mit Umfang und Zustellung statt der Aktion', () => {
    const { wrapper } = mount({
      ...item,
      quizShared: [{ attemptId: 'try-1', scope: 'selected', delivery: 'delivered' }]
    })
    expect(wrapper.get('[data-test="quiz-shared"]').text()).toBe('Geteilt · Ausgewählte Antworten · Zugestellt')
    expect(wrapper.find('[data-test="quiz-share-start"]').exists()).toBe(false)
  })
})
