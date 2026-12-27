import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import type { SessionId } from '@src/shared/brands'
import type { HistoryEntry } from '@src/shared/session'
import { useReadingHistory } from '@src/renderer/src/composables/use-reading-history'
import type { RenderJob, RenderResult } from '@src/renderer/src/preview/render-job'

const first = '0b9d3c55-6a3f-4c4e-8a2f-3d1f6c2e7a01' as SessionId
const second = '0b9d3c55-6a3f-4c4e-8a2f-3d1f6c2e7a02' as SessionId
const message = (text: string): HistoryEntry => ({ kind: 'message', role: 'assistant', text })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => ((resolve = yes), (reject = no)))
  return { promise, resolve, reject }
}

const settle = async () => {
  for (let round = 0; round < 5; round++) await nextTick()
}

function setup(history: (id: SessionId) => Promise<HistoryEntry[]>) {
  const id = ref(first)
  const jobs: RenderJob[] = []
  let done: (job: RenderJob, result: RenderResult) => void = () => undefined
  const close = vi.fn()
  const renderer = (callback: typeof done) => {
    done = callback
    return { render: (job: RenderJob) => void jobs.push(job), close }
  }
  const scope = effectScope()
  const reading = scope.run(() =>
    useReadingHistory({ id: () => id.value, activity: () => undefined }, shallowRef(), {
      history,
      renderer: renderer as never
    })
  )!
  /** Der Arbeits-Thread antwortet auf den ältesten offenen Auftrag mit dem Text in <em>. */
  const answer = () => {
    const job = jobs.shift()!
    done(job, { htmls: job.kind === 'markdowns' ? job.texts.map((text) => `<em>${text}</em>`) : [] })
  }
  return { id, reading, jobs, answer, scope, close }
}

describe('useReadingHistory: Verlauf der Leseansicht (infrastructure/24)', () => {
  it('zählt nur die letzte Antwort, wenn die Session wechselt', async () => {
    const late = deferred<HistoryEntry[]>()
    const history = vi.fn((id: SessionId) => (id === first ? late.promise : Promise.resolve([message('neu')])))
    const { id, reading } = setup(history)
    id.value = second
    await settle()
    late.resolve([message('alt')])
    await settle()
    expect(reading.history.value).toEqual([message('neu')])
  })

  it('meldet einen Fehler beim Laden lesbar', async () => {
    const answers = [Promise.resolve([message('a')]), Promise.reject(new Error('weg'))]
    const { id, reading } = setup(() => answers.shift()!)
    await settle()
    expect(reading.failure.value).toBeUndefined()
    id.value = second
    await settle()
    expect(reading.failure.value?.text).toBe('weg')
  })

  it('stellt die Nachrichten in Aufträgen zu fünf nacheinander dar, die neueste zuerst, und schließt den Arbeits-Thread beim Abbau', async () => {
    const texts = Array.from({ length: 7 }, (_, at) => `Nachricht ${at}`)
    const { reading, jobs, answer, scope, close } = setup(async () => texts.map(message))
    await settle()
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ kind: 'markdowns', texts: texts.slice(2).reverse() })
    answer()
    expect(jobs[0]).toMatchObject({ texts: texts.slice(0, 2).reverse() })
    answer()
    expect(jobs).toHaveLength(0)
    expect(reading.rendered.value.get('Nachricht 0')).toBe('<em>Nachricht 0</em>')
    scope.stop()
    expect(close).toHaveBeenCalled()
  })
})
