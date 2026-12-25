/** Die Rückfrage eines Abrufs (azure-devops/04): Sie gehört einem Fenster und nimmt nur ihre eigene Antwort an. */
import { describe, expect, it } from 'vitest'
import { createOverwriteQuestions } from '@src/main/azure-devops'
import type { EditedFile } from '@src/shared/azure-devops/backlog'

const files: EditedFile[] = [{ file: '1.md', title: 'Eins', change: 'update' }]
/** Ob schon geantwortet ist, ohne zu warten. */
const settled = (answer: Promise<unknown>) => Promise.race([answer.then(() => true), Promise.resolve(false)])

describe('Rückfragen zu von Hand geänderten Dateien', () => {
  it('stehen nur in ihrem Fenster und enden mit der Antwort', async () => {
    const questions = createOverwriteQuestions<number>()
    const answer = questions.ask(1, files, new AbortController().signal)
    const question = questions.of(1)
    expect(question?.files).toEqual(files)
    expect(questions.of(2)).toBeUndefined()
    questions.answer(1, String(question?.id), 'overwrite')
    expect(await answer).toBe('overwrite')
    expect(questions.of(1)).toBeUndefined()
  })

  it('nehmen weder die Antwort eines anderen Fensters noch die auf eine frühere Frage an', async () => {
    const questions = createOverwriteQuestions<number>()
    const before = questions.ask(1, files, new AbortController().signal)
    const old = String(questions.of(1)?.id)
    questions.answer(1, old, 'keep')
    await before
    const answer = questions.ask(1, files, new AbortController().signal)
    const id = String(questions.of(1)?.id)
    questions.answer(1, old, 'overwrite')
    questions.answer(2, id, 'overwrite')
    expect(await settled(answer)).toBe(false)
    questions.answer(1, id, 'keep')
    expect(await answer).toBe('keep')
  })

  it('enden mit einem Abbruch ohne Antwort; eine spätere zählt nicht mehr', async () => {
    const questions = createOverwriteQuestions<number>()
    const window = new AbortController()
    const answer = questions.ask(1, files, window.signal)
    const id = String(questions.of(1)?.id)
    window.abort()
    questions.answer(1, id, 'overwrite')
    expect(await answer).toBeUndefined()
    expect(questions.of(1)).toBeUndefined()
    expect(await questions.ask(1, files, window.signal)).toBeUndefined()
  })
})
