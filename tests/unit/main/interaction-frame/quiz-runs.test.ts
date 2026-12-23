// Ticket 28: Das Quiz im App-Rahmen. Der Hauptprozess wendet die Aktionen an, hält Lösungen bis zur passenden Aktion
// zurück, schreibt den Versuch in die Ansicht (Fortsetzen nach einem Neustart) und erzeugt nie ein Ereignis.
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom, type InteractionEventId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import type { QuizAction } from '@src/shared/interactions/quiz-run'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA } from '../interaction-mcp/harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const eid = (text: string): InteractionEventId => eventIdFrom(text)!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const signal = () => new AbortController().signal

function frameOver(store: ReturnType<typeof memoryInteractionStore>['store']) {
  let events = 0
  const controller = createStoredController(
    { now: () => T0, newId: () => I1, newEventId: () => eid(`c${++events}`) },
    store
  )
  const frame = createInteractionFrame({
    controller,
    host: fakeBrowserHost(),
    packages: fakeInteractionPackages(),
    newInstance: () => `g${++events}`
  })
  return { controller, frame }
}

async function created(input: Record<string, unknown> = quiz.full) {
  const memory = memoryInteractionStore(() => T0)
  const { controller, frame } = frameOver(memory.store)
  const made = await controller.call(
    caller,
    v.parse(interactionRequestSchema, { tool: 'create_interaction', input }),
    signal()
  )
  return { controller, frame, memory, made }
}

const page = fakePage(1)
const act = (frame: ReturnType<typeof frameOver>['frame'], action: QuizAction) =>
  frame.quiz(page, I1, { version: 1, action })

describe('Quiz im App-Rahmen', () => {
  it('nimmt das Quiz informativ an und zeigt Baustein, Aufgaben ohne Lösung und den Start', async () => {
    const { frame, made } = await created()
    expect(made).not.toHaveProperty('reason')
    const [item] = frame.items(ENV)
    expect(item).toMatchObject({ block: 'quiz', purpose: 'quiz', state: 'published', quizRun: { stage: 'start' } })
    expect(item?.quiz?.tasks).toHaveLength(6)
    expect(JSON.stringify(item)).not.toMatch(/correct|accepted|explanation|evidence|solution|Fristen/)
    expect(await frame.open(page, I1)).toEqual({ local: true })
  })

  it('weist ein blockierendes Quiz und eine Entscheidung mit Zweck quiz ab', async () => {
    const blocking = await created({ ...quiz.example, mode: 'blocking' })
    expect(blocking.made).toMatchObject({ reason: 'unsupported', path: '/mode' })
    const choice = {
      requestKey: 'k2',
      purpose: 'quiz',
      content: { type: 'choice', options: quiz.example.content.items[0]!.options }
    }
    const asQuiz = await created(choice)
    expect(asQuiz.made).toMatchObject({ reason: 'unsupported', path: '/purpose' })
  })

  it('gibt im Lernmodus erst nach „Prüfen“ Lösung, Erklärung und Beleg frei und sendet nichts', async () => {
    const { frame, controller } = await created()
    await frame.open(page, I1)
    act(frame, { type: 'start', mode: 'learn' })
    act(frame, { type: 'answer', taskId: 'delivery', value: 'declined' })
    expect(act(frame, { type: 'check', taskId: 'privacy' })).toMatchObject({ reason: 'invalid_input' })
    const checked = act(frame, { type: 'check', taskId: 'delivery' })
    expect(checked).toMatchObject({
      quizRun: {
        stage: 'task',
        attempt: {
          tasks: [
            {
              taskId: 'delivery',
              feedback: { status: 'wrong', solution: ['pending'], evidence: 'specs/vertrag.md, Kernwerkzeuge' }
            },
            ...Array(5).fill(expect.anything())
          ]
        }
      }
    })
    expect(controller.book().interactions['i1']?.events).toEqual([])
    expect(controller.deliveries(ENV)).toEqual([])
  })

  it('setzt einen Selbsttest nach einem Neustart mit Antworten und Markierung fort', async () => {
    const { frame, memory } = await created()
    await frame.open(page, I1)
    act(frame, { type: 'start', mode: 'test' })
    act(frame, { type: 'answer', taskId: 'delivery', value: 'pending' })
    act(frame, { type: 'mark', taskId: 'privacy' })
    frame.dispose()
    const again = frameOver(memory.store)
    const [item] = again.frame.items(ENV)
    expect(item?.quizRun).toMatchObject({
      stage: 'task',
      attempt: {
        mode: 'test',
        marks: ['privacy'],
        tasks: [{ taskId: 'delivery', answer: 'pending' }, ...Array(5).fill(expect.anything())]
      }
    })
  })

  it('nimmt aus einem anderen Fenster oder für eine alte Fassung keine Aktion an', async () => {
    const { frame } = await created()
    await frame.open(page, I1)
    expect(frame.quiz(fakePage(2), I1, { version: 1, action: { type: 'start', mode: 'learn' } })).toEqual({
      reason: 'unauthorized'
    })
    expect(frame.quiz(page, I1, { version: 2, action: { type: 'start', mode: 'learn' } })).toEqual({
      reason: 'conflict'
    })
  })
})
