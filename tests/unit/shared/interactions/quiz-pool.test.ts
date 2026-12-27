// Ticket 32: Aufgabenpool nach Lernziel und Schwierigkeitsgrad, reproduzierbar je Versuch, mit Vorabprüfung der
// erreichbaren Pfade beim Anlegen. Pool, Lernziel und Zeitgrenze ändern weder Bewertung noch Schlüssel.
import fixture from '@fixtures/agent-driven-interactions/quick/quiz-pool.json'
import quizFixture from '@fixtures/agent-driven-interactions/quick/quiz.json'
import { describe, expect, it } from 'vitest'
import { QUICK_ERRORS } from '@src/shared/interactions/docs/errors'
import { BASE_ERRORS } from '@src/shared/interactions/docs/errors-base'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { quizFrameOf } from '@src/shared/interactions/quick/quiz'
import { quizModelOf, type QuizContent } from '@src/shared/interactions/quick/quiz-content'
import { drawOrder, eligibleTasks, poolGroups, poolSize } from '@src/shared/interactions/quick/quiz-pool'
import { applyQuizAction, type QuizRunState } from '@src/shared/interactions/quiz-run'
import { quizKeyFingerprint } from '@src/shared/interactions/quiz-scoring'
import { ok } from './interactions.testutil'

const contentOf = (raw: unknown) => ok(readCreateRequest({ requestKey: 'k1', content: raw })).content as QuizContent
const content = contentOf(fixture.example.content)
const quiz = quizModelOf(content)!

describe('Pool: Einschränkung und Gruppen', () => {
  it('schränkt nach Lernziel und Schwierigkeitsgrad ein und hält bedingte Pfade zusammen', () => {
    expect(eligibleTasks(content)).toEqual(['wait', 'retry', 'cursor', 'ack'])
    expect(poolGroups(content, quiz)).toEqual([['wait'], ['retry', 'cursor'], ['ack']])
    expect(poolSize(content, quiz)).toEqual({ draw: 2, groups: 3, tasks: 4 })
  })

  it('zeigt dem Rahmen Lernziele, Pool, Zeitgrenze und je Aufgabe Lernziel und Grad, ohne Lösung', () => {
    const frame = quizFrameOf(content)
    expect(frame).toMatchObject({
      objectives: [
        { id: 'delivery', label: 'Zustellung' },
        { id: 'privacy', label: 'Datenschutz' }
      ],
      pool: { draw: 2, groups: 3, tasks: 4 },
      timeLimit: { minutes: 10, extendMinutes: 5 }
    })
    expect(frame.tasks[0]).toMatchObject({ id: 'wait', objective: 'delivery', difficulty: 'basic' })
    expect(JSON.stringify(frame)).not.toContain('"correct"')
  })
})

describe('Pool: reproduzierbare Auswahl und Reihenfolge', () => {
  it('ergibt zum selben Samen dieselbe Folge, zieht genau draw Gruppen und reißt keinen Pfad auseinander', () => {
    const seeds = Array.from({ length: 40 }, (_, index) => `samen-${index}`)
    for (const seed of seeds) {
      const order = drawOrder(content, quiz, seed)
      expect(drawOrder(content, quiz, seed)).toEqual(order)
      const groups = poolGroups(content, quiz).filter((group) => group.some((id) => order.includes(id)))
      expect(groups).toHaveLength(2)
      for (const group of groups)
        expect(order.indexOf(group[1] ?? group[0]!) - order.indexOf(group[0]!)).toBe(group.length - 1)
    }
    const orders = new Set(seeds.map((seed) => drawOrder(content, quiz, seed).join()))
    expect(orders.size).toBeGreaterThan(2)
  })

  it('behält ohne shuffle die Reihenfolge des Autors und nimmt ohne Pool alle Aufgaben', () => {
    const plain = contentOf({ ...fixture.example.content, pool: { draw: 3 } })
    const model = quizModelOf(plain)!
    const author = ['wait', 'retry', 'cursor', 'ack', 'expert', 'local']
    for (const seed of ['a', 'b', 'c', 'd']) {
      const order = drawOrder(plain, model, seed)
      expect(order).toEqual(author.filter((id) => order.includes(id)))
      expect(poolGroups(plain, model).filter((group) => order.includes(group[0]!))).toHaveLength(3)
    }
    const { pool: _pool, ...free } = fixture.example.content
    const all = contentOf(free)
    expect(drawOrder(all, quizModelOf(all)!, 'x')).toEqual(['wait', 'retry', 'cursor', 'ack', 'expert', 'local'])
  })

  it('legt den Samen am Versuch ab; eine Wiederholung zieht nicht neu, sondern übt die Fehler', () => {
    const context = { seed: 's-1', startOrder: (seed: string) => drawOrder(content, quiz, seed) }
    const started = applyQuizAction(quiz, {}, { type: 'start', mode: 'learn' }, () => false, context)
    if ('reason' in started) throw new Error(started.reason)
    const attempt = started.run.attempt!
    expect(attempt.seed).toBe('s-1')
    expect(attempt.order).toEqual(drawOrder(content, quiz, 's-1'))
    const run = answeredAndChecked(started.run, attempt.order, context)
    const submitted = applyQuizAction(quiz, run, { type: 'submit' }, () => false, context)
    if ('reason' in submitted) throw new Error(submitted.reason)
    expect(submitted.run.quiz?.attempts[0]?.seed).toBe('s-1')
    const retried = applyQuizAction(quiz, submitted.run, { type: 'retry' }, () => false, { ...context, seed: 's-2' })
    if ('reason' in retried) throw new Error(retried.reason)
    expect(retried.run.attempt?.seed).toBeUndefined()
    expect(retried.run.attempt?.order.every((id) => attempt.order.includes(id))).toBe(true)
  })
})

const guessFor = (task: (typeof quiz.tasks)[number]) =>
  task.kind === 'true_false' ? true : task.kind === 'single' ? 'again' : '1'

/** Beantwortet und prüft jede Aufgabe des Versuchs der Reihe nach, mit einer festen Antwort je Art. */
function answeredAndChecked(
  start: QuizRunState,
  order: readonly string[],
  context: Parameters<typeof applyQuizAction>[4]
): QuizRunState {
  let run = start
  for (const id of order) {
    const value = guessFor(quiz.tasks.find((each) => each.id === id)!)
    for (const action of [
      { type: 'answer', taskId: id, value },
      { type: 'check', taskId: id }
    ] as const) {
      const next = applyQuizAction(quiz, run, action, () => false, context)
      if (!('reason' in next)) run = next.run
    }
  }
  return run
}

describe('Pool: Vorabprüfung beim Anlegen', () => {
  it('nimmt das Beispiel an', () => {
    expect(readCreateRequest(fixture.example)).toMatchObject({ level: 'quick', purpose: 'quiz' })
  })

  it.each(fixture.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })
})

describe('Fehlerfälle in get_docs', () => {
  it('nennt nur Fehlerfälle des Pools, die die Prüfung wirklich meldet', () => {
    // Die allgemeinen Quizfälle aus 46 (`errors-base.ts`) prüft der Vertragstest gegen ihre eigene Fixture.
    const errors = QUICK_ERRORS.quiz.filter((error) => !BASE_ERRORS.quiz.some((base) => base === error))
    expect(errors.length).toBeGreaterThan(0)
    for (const error of errors) {
      const shape = new RegExp(`^${error.path.replaceAll('<i>', '\\d+')}$`)
      expect(fixture.invalid.some((row) => shape.test(row.path) && row.rule === error.rule)).toBe(true)
    }
  })
})

describe('Schlüssel', () => {
  it('bleibt mit Lernziel, Grad, Pool und Zeitgrenze derselbe wie ohne', () => {
    const base = contentOf(quizFixture.full.content)
    const withPool = contentOf({
      ...quizFixture.full.content,
      objectives: [{ id: 'all', label: 'Alles' }],
      pool: { objectives: ['all'], shuffle: true },
      timeLimit: { minutes: 5 },
      items: quizFixture.full.content.items.map((item) => ({ ...item, objective: 'all', difficulty: 'basic' }))
    })
    expect(quizKeyFingerprint(quizModelOf(withPool)!)).toBe(quizKeyFingerprint(quizModelOf(base)!))
  })
})
